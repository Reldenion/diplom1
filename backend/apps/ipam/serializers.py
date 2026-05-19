"""
Serializers for IPAM models.

Includes nested serialization, IP conflict validation,
and computed utilization stats.
"""
import ipaddress

from rest_framework import serializers

from .models import IPAddress, Subnet, VLAN, VRF


# ---------------------------------------------------------------------------
# VRF
# ---------------------------------------------------------------------------

class VRFSerializer(serializers.ModelSerializer):
    subnet_count = serializers.SerializerMethodField()

    class Meta:
        model = VRF
        fields = [
            "id", "name", "rd", "description", "enforce_unique",
            "subnet_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_subnet_count(self, obj: VRF) -> int:
        return obj.subnets.count()


# ---------------------------------------------------------------------------
# VLAN
# ---------------------------------------------------------------------------

class VLANSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = VLAN
        fields = [
            "id", "vid", "name", "status", "status_display",
            "description", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_vid(self, value: int) -> int:
        if not (1 <= value <= 4094):
            raise serializers.ValidationError("VLAN ID должен быть в диапазоне 1–4094.")
        return value


# ---------------------------------------------------------------------------
# IP Address
# ---------------------------------------------------------------------------

class IPAddressSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    vrf_name = serializers.CharField(source="vrf.name", read_only=True, allow_null=True)

    class Meta:
        model = IPAddress
        fields = [
            "id", "address", "subnet", "vrf", "vrf_name", "status",
            "status_display", "dns_name", "description", "assigned_to",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_address(self, value: str) -> str:
        try:
            ipaddress.ip_address(value)
        except ValueError as exc:
            raise serializers.ValidationError(f"Некорректный IP: {exc}") from exc
        return value

    def validate(self, attrs: dict) -> dict:
        """Cross-field validation: IP must belong to the subnet and not be
        a network or broadcast address."""
        address = attrs.get("address") or (self.instance.address if self.instance else None)
        subnet = attrs.get("subnet") or (self.instance.subnet if self.instance else None)

        if address and subnet:
            try:
                ip_obj = ipaddress.ip_address(address)
                net = ipaddress.ip_network(subnet.network, strict=False)

                # Must be inside the subnet at all
                if ip_obj not in net:
                    raise serializers.ValidationError(
                        {"address": f"Адрес {address} не принадлежит подсети {subnet.network}."}
                    )

                # Block network address (e.g. 192.168.1.0 for /24).
                # NOT applied to /31 or /32: RFC 3021 / loopback — all bits usable.
                is_host_route = net.prefixlen >= 31
                if not is_host_route and ip_obj == net.network_address:
                    raise serializers.ValidationError(
                        {"address": (
                            f"{address} — адрес сети подсети {subnet.network} "
                            f"и не может быть назначен хосту."
                        )}
                    )

                # Block broadcast address (e.g. 192.168.1.255 for /24).
                # NOT applied to /31 or /32 (no broadcast concept there).
                if not is_host_route and net.version == 4 and ip_obj == net.broadcast_address:
                    raise serializers.ValidationError(
                        {"address": (
                            f"{address} — широковещательный адрес подсети {subnet.network} "
                            f"и не может быть назначен хосту."
                        )}
                    )

            except ValueError:
                pass  # Caught by field-level validate_address

        return attrs


# ---------------------------------------------------------------------------
# Subnet
# ---------------------------------------------------------------------------

class SubnetListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for list views / tree nodes."""

    vrf_name = serializers.CharField(source="vrf.name", read_only=True, allow_null=True)
    vlan_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    utilization = serializers.SerializerMethodField()
    ip_count = serializers.SerializerMethodField()
    total_hosts = serializers.IntegerField(read_only=True)
    prefix_length = serializers.IntegerField(read_only=True)
    children_count = serializers.SerializerMethodField()

    class Meta:
        model = Subnet
        fields = [
            "id", "network", "prefix_length", "vrf", "vrf_name", "vlan",
            "vlan_name", "parent", "status", "status_display", "description",
            "tags", "utilization", "ip_count", "total_hosts", "children_count",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_vlan_name(self, obj: Subnet) -> str | None:
        return str(obj.vlan) if obj.vlan else None

    def get_utilization(self, obj: Subnet) -> float:
        return obj.utilization_percent()

    def get_ip_count(self, obj: Subnet) -> int:
        return obj.ip_addresses.count()

    def get_children_count(self, obj: Subnet) -> int:
        return obj.children.count()


class SubnetDetailSerializer(SubnetListSerializer):
    """Full serializer including nested IP addresses for detail view."""

    ip_addresses = IPAddressSerializer(many=True, read_only=True)
    children = serializers.SerializerMethodField()

    class Meta(SubnetListSerializer.Meta):
        fields = SubnetListSerializer.Meta.fields + ["ip_addresses", "children"]

    def get_children(self, obj: Subnet) -> list:
        return SubnetListSerializer(obj.children.all(), many=True).data


class SubnetWriteSerializer(serializers.ModelSerializer):
    """Serializer for create/update operations with full validation."""

    class Meta:
        model = Subnet
        fields = [
            "id", "network", "vrf", "vlan", "parent", "status",
            "description", "tags",
        ]
        read_only_fields = ["id"]

    def validate_network(self, value: str) -> str:
        try:
            net = ipaddress.ip_network(value, strict=False)
            return str(net)
        except ValueError as exc:
            raise serializers.ValidationError(f"Некорректный CIDR: {exc}") from exc

    def validate(self, attrs: dict) -> dict:
        """Check for overlapping subnets in the same VRF."""
        network_str = attrs.get("network") or (self.instance.network if self.instance else None)
        vrf = attrs.get("vrf") or (self.instance.vrf if self.instance else None)

        if network_str:
            new_net = ipaddress.ip_network(network_str, strict=False)
            qs = Subnet.objects.filter(vrf=vrf)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)

            for existing_cidr in qs.values_list("network", flat=True):
                existing_net = ipaddress.ip_network(existing_cidr, strict=False)
                if new_net.overlaps(existing_net):
                    raise serializers.ValidationError(
                        {
                            "network": (
                                f"Подсеть {new_net} пересекается с существующей "
                                f"{existing_net} в том же VRF."
                            )
                        }
                    )

        # Validate parent containment
        parent = attrs.get("parent") or (self.instance.parent if self.instance else None)
        if parent and network_str:
            parent_net = ipaddress.ip_network(parent.network, strict=False)
            new_net = ipaddress.ip_network(network_str, strict=False)
            if not parent_net.supernet_of(new_net):
                raise serializers.ValidationError(
                    {"parent": f"Подсеть {new_net} не входит в {parent_net}."}
                )

        return attrs

    def create(self, validated_data: dict) -> Subnet:
        instance = Subnet(**validated_data)
        instance.full_clean()
        instance.save()
        return instance

    def update(self, instance: Subnet, validated_data: dict) -> Subnet:
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.full_clean()
        instance.save()
        return instance


# ---------------------------------------------------------------------------
# Stats / Summary
# ---------------------------------------------------------------------------

class SubnetStatsSerializer(serializers.Serializer):
    """Serializer for dashboard statistics."""

    total_subnets = serializers.IntegerField()
    total_ips = serializers.IntegerField()
    active_ips = serializers.IntegerField()
    reserved_ips = serializers.IntegerField()
    free_ips = serializers.IntegerField()
    top_utilized = SubnetListSerializer(many=True)
