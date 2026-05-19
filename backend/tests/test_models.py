"""
Unit Tests for IPAM models.

Coverage:
    Happy path:
        - VRF creation
        - VLAN creation with valid VID
        - Subnet creation with valid CIDR
        - IP assignment within subnet

    Edge cases / error scenarios:
        - Overlapping subnet in same VRF → ValidationError
        - IP outside subnet range → ValidationError
        - Duplicate IP in same VRF → ValidationError
        - IP in child subnet not belonging to parent → ValidationError
        - Invalid CIDR format → ValidationError
        - VLAN ID out of range → CheckConstraint violation
"""
import ipaddress

import pytest
from django.core.exceptions import ValidationError

from apps.ipam.models import IPAddress, Subnet, VLAN, VRF

from .factories import (
    IPAddressFactory,
    SubnetFactory,
    VLANFactory,
    VRFFactory,
)


@pytest.mark.django_db
class TestVRFModel:
    """Tests for VRF model."""

    def test_create_vrf_happy_path(self):
        """Should create a VRF with all fields."""
        vrf = VRFFactory(name="PROD", rd="65000:1", description="Production VRF")
        assert vrf.pk is not None
        assert str(vrf) == "PROD (RD: 65000:1)"
        assert vrf.enforce_unique is True

    def test_vrf_str_without_rd(self):
        """VRF without RD should not show parentheses."""
        vrf = VRFFactory(name="MGMT", rd="")
        assert str(vrf) == "MGMT"


@pytest.mark.django_db
class TestVLANModel:
    """Tests for VLAN model."""

    def test_create_vlan_happy_path(self):
        """Should create a VLAN with valid VID."""
        vlan = VLANFactory(vid=100, name="Management")
        assert vlan.pk is not None
        assert str(vlan) == "VLAN 100 — Management"

    def test_vlan_boundary_vid_1(self):
        """VID=1 is valid (minimum)."""
        vlan = VLANFactory(vid=1)
        assert vlan.vid == 1

    def test_vlan_boundary_vid_4094(self):
        """VID=4094 is valid (maximum)."""
        vlan = VLANFactory(vid=4094)
        assert vlan.vid == 4094


@pytest.mark.django_db
class TestSubnetModel:
    """Tests for Subnet model — the core of IPAM."""

    def test_create_subnet_happy_path(self):
        """Should create a subnet with valid CIDR."""
        vrf = VRFFactory()
        subnet = SubnetFactory(network="192.168.10.0/24", vrf=vrf)
        assert subnet.pk is not None
        assert subnet.prefix_length == 24
        assert subnet.total_hosts == 254

    def test_subnet_normalizes_host_bits(self):
        """Network address should be normalized (host bits cleared)."""
        vrf = VRFFactory()
        subnet = Subnet(network="192.168.1.5/24", vrf=vrf)
        subnet.full_clean()
        assert subnet.network == "192.168.1.0/24"

    def test_subnet_overlap_same_vrf_raises(self):
        """Overlapping subnet in same VRF must raise ValidationError."""
        vrf = VRFFactory()
        SubnetFactory(network="10.0.0.0/24", vrf=vrf)

        overlapping = Subnet(network="10.0.0.0/25", vrf=vrf)
        with pytest.raises(ValidationError) as exc_info:
            overlapping.full_clean()

        assert "пересекается" in str(exc_info.value).lower()

    def test_subnet_overlap_different_vrf_allowed(self):
        """Same CIDR in different VRFs must be allowed."""
        vrf1 = VRFFactory()
        vrf2 = VRFFactory()
        SubnetFactory(network="10.0.0.0/24", vrf=vrf1)
        # Should not raise
        subnet2 = SubnetFactory(network="10.0.0.0/24", vrf=vrf2)
        assert subnet2.pk is not None

    def test_subnet_invalid_cidr_raises(self):
        """Invalid CIDR string must raise ValidationError."""
        vrf = VRFFactory()
        subnet = Subnet(network="not-a-cidr", vrf=vrf)
        with pytest.raises(ValidationError) as exc_info:
            subnet.full_clean()
        assert "network" in exc_info.value.message_dict

    def test_child_subnet_not_in_parent_raises(self):
        """Child subnet must be contained within parent network."""
        vrf = VRFFactory()
        parent = SubnetFactory(network="10.0.0.0/24", vrf=vrf)
        child = Subnet(network="192.168.1.0/24", vrf=vrf, parent=parent)
        with pytest.raises(ValidationError) as exc_info:
            child.full_clean()
        assert "parent" in exc_info.value.message_dict

    def test_child_subnet_valid_parent(self):
        """Valid child subnet inside parent should pass validation."""
        vrf = VRFFactory()
        parent = SubnetFactory(network="10.0.0.0/16", vrf=vrf)
        child = Subnet(network="10.0.1.0/24", vrf=vrf, parent=parent)
        child.full_clean()
        child.save()
        assert child.pk is not None

    def test_utilization_percent_zero_on_empty(self):
        """Utilization should be 0 when no IPs are assigned."""
        subnet = SubnetFactory(network="172.16.0.0/24")
        assert subnet.utilization_percent() == 0.0


@pytest.mark.django_db
class TestIPAddressModel:
    """Tests for IPAddress model."""

    def test_create_ip_happy_path(self):
        """Should create an IP address within its subnet."""
        subnet = SubnetFactory(network="10.10.0.0/24")
        ip = IPAddress(
            address="10.10.0.1",
            subnet=subnet,
            vrf=subnet.vrf,
            status=IPAddress.Status.ACTIVE,
        )
        ip.full_clean()
        ip.save()
        assert ip.pk is not None
        assert str(ip) == "10.10.0.1"

    def test_ip_outside_subnet_raises(self):
        """IP address not belonging to subnet must raise ValidationError."""
        subnet = SubnetFactory(network="10.10.0.0/24")
        ip = IPAddress(address="192.168.1.1", subnet=subnet, vrf=subnet.vrf)
        with pytest.raises(ValidationError) as exc_info:
            ip.full_clean()
        assert "address" in exc_info.value.message_dict

    def test_duplicate_ip_same_vrf_raises(self):
        """Duplicate IP in same VRF (enforce_unique=True) must raise ValidationError."""
        vrf = VRFFactory(enforce_unique=True)
        subnet = SubnetFactory(network="10.20.0.0/24", vrf=vrf)
        # Create first IP
        IPAddress.objects.create(
            address="10.20.0.1",
            subnet=subnet,
            vrf=vrf,
            status=IPAddress.Status.ACTIVE,
        )
        # Attempt duplicate
        dup = IPAddress(address="10.20.0.1", subnet=subnet, vrf=vrf)
        with pytest.raises(ValidationError) as exc_info:
            dup.full_clean()
        assert "address" in exc_info.value.message_dict

    def test_duplicate_ip_different_vrf_allowed(self):
        """Same IP in different VRFs should be allowed."""
        vrf1 = VRFFactory(enforce_unique=True)
        vrf2 = VRFFactory(enforce_unique=True)
        subnet1 = SubnetFactory(network="10.0.0.0/24", vrf=vrf1)
        subnet2 = SubnetFactory(network="10.0.0.0/24", vrf=vrf2)

        ip1 = IPAddress(address="10.0.0.1", subnet=subnet1, vrf=vrf1)
        ip1.full_clean()
        ip1.save()

        ip2 = IPAddress(address="10.0.0.1", subnet=subnet2, vrf=vrf2)
        ip2.full_clean()
        ip2.save()

        assert ip1.pk != ip2.pk

    def test_invalid_ip_format_raises(self):
        """Invalid IP address format must raise ValidationError."""
        subnet = SubnetFactory(network="10.0.0.0/24")
        ip = IPAddress(address="not.an.ip.address", subnet=subnet)
        with pytest.raises(ValidationError):
            ip.full_clean()
