"""Django-filter FilterSets for IPAM models."""
import django_filters

from .models import IPAddress, Subnet


class SubnetFilter(django_filters.FilterSet):
    vrf = django_filters.NumberFilter(field_name="vrf__id")
    vlan = django_filters.NumberFilter(field_name="vlan__id")
    status = django_filters.CharFilter(field_name="status")
    parent = django_filters.NumberFilter(field_name="parent__id")
    has_parent = django_filters.BooleanFilter(
        field_name="parent", lookup_expr="isnull", exclude=True
    )

    class Meta:
        model = Subnet
        fields = ["vrf", "vlan", "status", "parent", "has_parent"]


class IPAddressFilter(django_filters.FilterSet):
    subnet = django_filters.NumberFilter(field_name="subnet__id")
    vrf = django_filters.NumberFilter(field_name="vrf__id")
    status = django_filters.CharFilter(field_name="status")
    assigned_to = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = IPAddress
        fields = ["subnet", "vrf", "status", "assigned_to"]
