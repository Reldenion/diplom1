"""
IPAM ViewSets - CRUD for VRF, VLAN, Subnet, IPAddress.

All write operations are protected by IsReadOnlyOrNetworkEngineer.
Stats endpoint returns dashboard aggregates.
"""
import ipaddress as _ip
import logging

from django.db.models import Count, Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.permissions import IsReadOnlyOrNetworkEngineer

from .filters import IPAddressFilter, SubnetFilter
from .models import IPAddress, Subnet, VLAN, VRF
from .serializers import (
    IPAddressSerializer,
    SubnetDetailSerializer,
    SubnetListSerializer,
    SubnetStatsSerializer,
    SubnetWriteSerializer,
    VLANSerializer,
    VRFSerializer,
)

logger = logging.getLogger(__name__)


class VRFViewSet(viewsets.ModelViewSet):
    """CRUD for VRF instances."""

    queryset = VRF.objects.all().order_by("name")
    serializer_class = VRFSerializer
    permission_classes = [IsReadOnlyOrNetworkEngineer]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "rd", "description"]
    ordering_fields = ["name", "created_at"]


class VLANViewSet(viewsets.ModelViewSet):
    """CRUD for VLAN instances."""

    queryset = VLAN.objects.all().order_by("vid")
    serializer_class = VLANSerializer
    permission_classes = [IsReadOnlyOrNetworkEngineer]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ["status"]
    search_fields = ["name", "description"]
    ordering_fields = ["vid", "name"]


class SubnetViewSet(viewsets.ModelViewSet):
    """
    CRUD for subnets with conflict detection.

    Actions:
    - list          paginated, filterable list
    - tree          hierarchical representation (root subnets + children)
    - stats         dashboard aggregates
    - available-ips list of free host addresses in a subnet
    """

    queryset = Subnet.objects.select_related("vrf", "vlan", "parent").all()
    permission_classes = [IsReadOnlyOrNetworkEngineer]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = SubnetFilter
    search_fields = ["network", "description", "tags"]
    ordering_fields = ["network", "created_at", "status"]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return SubnetWriteSerializer
        if self.action == "retrieve":
            return SubnetDetailSerializer
        return SubnetListSerializer

    @action(detail=False, methods=["get"], url_path="tree")
    def tree(self, request: Request) -> Response:
        """Return top-level subnets with nested children (hierarchical tree)."""
        vrf_id = request.query_params.get("vrf")
        qs = Subnet.objects.filter(parent__isnull=True).select_related("vrf", "vlan")
        if vrf_id:
            qs = qs.filter(vrf_id=vrf_id)
        serializer = SubnetDetailSerializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request: Request) -> Response:
        """Return aggregated statistics for the dashboard.

        free_ips = sum of usable host capacity in all subnets minus assigned IP records.
        For IPv4 subnets:
          - /32 and /31: all addresses are usable (RFC 3021 / loopback)
          - otherwise: num_addresses - 2  (excl. network addr + broadcast)
        For IPv6: all addresses usable (no broadcast concept).
        """
        total_subnets = Subnet.objects.count()
        total_ips = IPAddress.objects.count()
        active_ips = IPAddress.objects.filter(status=IPAddress.Status.ACTIVE).count()
        reserved_ips = IPAddress.objects.filter(status=IPAddress.Status.RESERVED).count()

        total_capacity = 0
        for network_str in Subnet.objects.values_list("network", flat=True):
            try:
                net = _ip.ip_network(network_str, strict=False)
                if net.version == 4:
                    if net.prefixlen >= 31:
                        total_capacity += net.num_addresses
                    else:
                        total_capacity += max(net.num_addresses - 2, 0)
                else:
                    total_capacity += net.num_addresses
            except ValueError:
                pass

        free_ips = max(total_capacity - total_ips, 0)

        top_utilized = (
            Subnet.objects.annotate(
                used=Count(
                    "ip_addresses",
                    filter=Q(ip_addresses__status=IPAddress.Status.ACTIVE),
                )
            )
            .order_by("-used")[:5]
        )

        data = {
            "total_subnets": total_subnets,
            "total_ips": total_ips,
            "active_ips": active_ips,
            "reserved_ips": reserved_ips,
            "free_ips": free_ips,
            "top_utilized": top_utilized,
        }
        serializer = SubnetStatsSerializer(data)
        return Response(serializer.data)

    @action(detail=True, methods=["get"], url_path="available-ips")
    def available_ips(self, request: Request, pk: int | None = None) -> Response:
        """Return list of free IP addresses in this subnet."""
        subnet = self.get_object()
        used_ips = set(subnet.ip_addresses.values_list("address", flat=True))
        network = subnet.ip_network
        free = [
            str(ip)
            for ip in network.hosts()
            if str(ip) not in used_ips
        ][:100]
        return Response({"subnet": subnet.network, "available": free, "count": len(free)})


class IPAddressViewSet(viewsets.ModelViewSet):
    """CRUD for individual IP addresses."""

    queryset = IPAddress.objects.select_related("subnet", "vrf").all()
    serializer_class = IPAddressSerializer
    permission_classes = [IsReadOnlyOrNetworkEngineer]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class = IPAddressFilter
    search_fields = ["address", "dns_name", "assigned_to", "description"]
    ordering_fields = ["address", "status", "created_at"]

    def perform_create(self, serializer: IPAddressSerializer) -> None:
        instance = serializer.save()
        logger.info(
            "IP %s created in subnet %s by user %s",
            instance.address,
            instance.subnet.network,
            self.request.user.username,
        )

    def perform_destroy(self, instance: IPAddress) -> None:
        logger.info(
            "IP %s deleted from subnet %s by user %s",
            instance.address,
            instance.subnet.network,
            self.request.user.username,
        )
        instance.delete()
