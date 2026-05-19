"""
API Integration Tests for IPAM endpoints.

Coverage:
    Authentication:
        - Login returns JWT tokens
        - Unauthorized request is rejected

    RBAC:
        - ReadOnly user cannot create/update/delete
        - NetworkEng can create subnets
        - Admin can manage users

    Subnet API:
        - CRUD operations
        - Overlap detection via API
        - Tree endpoint
        - Available IPs endpoint

    IPAddress API:
        - Create with valid subnet
        - Create with IP outside subnet → 400

    Audit:
        - Audit log created after subnet creation
"""
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.audit.models import AuditLog
from apps.ipam.models import IPAddress, Subnet

from .factories import (
    AdminUserFactory,
    IPAddressFactory,
    ReadOnlyUserFactory,
    SubnetFactory,
    UserFactory,
    VRFFactory,
)


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def auth_client(api_client: APIClient) -> APIClient:
    """APIClient authenticated as a Network Engineer."""
    user = UserFactory()
    api_client.force_authenticate(user=user)
    return api_client


@pytest.fixture
def admin_client(api_client: APIClient) -> APIClient:
    user = AdminUserFactory()
    api_client.force_authenticate(user=user)
    return api_client


@pytest.fixture
def readonly_client(api_client: APIClient) -> APIClient:
    user = ReadOnlyUserFactory()
    api_client.force_authenticate(user=user)
    return api_client


# ---------------------------------------------------------------------------
# Authentication Tests
# ---------------------------------------------------------------------------

@pytest.mark.django_db
class TestAuthentication:
    def test_login_returns_tokens(self, api_client: APIClient):
        """POST /api/v1/auth/token/ with valid credentials returns access+refresh."""
        user = UserFactory()
        user.set_password("ValidPass123!")
        user.save()

        resp = api_client.post(
            "/api/v1/auth/token/",
            {"username": user.username, "password": "ValidPass123!"},
        )
        assert resp.status_code == status.HTTP_200_OK
        assert "access" in resp.data
        assert "refresh" in resp.data
        assert "user" in resp.data

    def test_unauthenticated_request_rejected(self, api_client: APIClient):
        """Unauthenticated requests must return 401."""
        resp = api_client.get("/api/v1/ipam/subnets/")
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_invalid_credentials_rejected(self, api_client: APIClient):
        """Wrong password must return 401."""
        UserFactory(username="testuser")
        resp = api_client.post(
            "/api/v1/auth/token/",
            {"username": "testuser", "password": "wrongpassword"},
        )
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED


# ---------------------------------------------------------------------------
# RBAC Tests
# ---------------------------------------------------------------------------

@pytest.mark.django_db
class TestRBACPermissions:
    def test_readonly_cannot_create_subnet(self, readonly_client: APIClient):
        """ReadOnly user attempting POST should get 403."""
        vrf = VRFFactory()
        resp = readonly_client.post(
            "/api/v1/ipam/subnets/",
            {"network": "192.168.100.0/24", "vrf": vrf.pk, "status": "active"},
        )
        assert resp.status_code == status.HTTP_403_FORBIDDEN

    def test_readonly_can_list_subnets(self, readonly_client: APIClient):
        """ReadOnly user can GET subnet list."""
        SubnetFactory()
        resp = readonly_client.get("/api/v1/ipam/subnets/")
        assert resp.status_code == status.HTTP_200_OK

    def test_network_eng_can_create_subnet(self, auth_client: APIClient):
        """Network Engineer can create a subnet."""
        vrf = VRFFactory()
        resp = auth_client.post(
            "/api/v1/ipam/subnets/",
            {"network": "172.20.0.0/24", "vrf": vrf.pk, "status": "active"},
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert Subnet.objects.filter(network="172.20.0.0/24").exists()

    def test_readonly_cannot_delete_subnet(self, readonly_client: APIClient):
        """ReadOnly user attempting DELETE should get 403."""
        subnet = SubnetFactory()
        resp = readonly_client.delete(f"/api/v1/ipam/subnets/{subnet.pk}/")
        assert resp.status_code == status.HTTP_403_FORBIDDEN

    def test_admin_can_create_user(self, admin_client: APIClient):
        """Admin can create new users via API."""
        resp = admin_client.post(
            "/api/v1/auth/users/",
            {
                "username": "neweng",
                "email": "neweng@ipam.local",
                "role": "network_eng",
                "password": "SecurePass123!",
                "password_confirm": "SecurePass123!",
            },
        )
        assert resp.status_code == status.HTTP_201_CREATED

    def test_network_eng_cannot_create_user(self, auth_client: APIClient):
        """Network Engineer cannot create users (admin only)."""
        resp = auth_client.post(
            "/api/v1/auth/users/",
            {
                "username": "hacker",
                "email": "hacker@evil.com",
                "role": "admin",
                "password": "SecurePass123!",
                "password_confirm": "SecurePass123!",
            },
        )
        assert resp.status_code == status.HTTP_403_FORBIDDEN


# ---------------------------------------------------------------------------
# Subnet API Tests
# ---------------------------------------------------------------------------

@pytest.mark.django_db
class TestSubnetAPI:
    def test_list_subnets(self, auth_client: APIClient):
        """GET /subnets/ returns paginated list."""
        SubnetFactory.create_batch(3)
        resp = auth_client.get("/api/v1/ipam/subnets/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["count"] >= 3

    def test_create_subnet(self, auth_client: APIClient):
        """POST creates subnet and returns 201."""
        vrf = VRFFactory()
        resp = auth_client.post(
            "/api/v1/ipam/subnets/",
            {"network": "10.100.0.0/24", "vrf": vrf.pk, "status": "active"},
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert resp.data["network"] == "10.100.0.0/24"

    def test_create_overlapping_subnet_rejected(self, auth_client: APIClient):
        """POST with overlapping CIDR in same VRF must return 400."""
        vrf = VRFFactory()
        SubnetFactory(network="10.0.0.0/24", vrf=vrf)

        resp = auth_client.post(
            "/api/v1/ipam/subnets/",
            {"network": "10.0.0.0/25", "vrf": vrf.pk, "status": "active"},
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        error_text = str(resp.data)
        assert "пересекается" in error_text.lower() or "overlap" in error_text.lower()

    def test_get_tree_endpoint(self, auth_client: APIClient):
        """GET /subnets/tree/ returns top-level subnets."""
        vrf = VRFFactory()
        SubnetFactory(network="10.0.0.0/8", vrf=vrf, parent=None)
        resp = auth_client.get("/api/v1/ipam/subnets/tree/")
        assert resp.status_code == status.HTTP_200_OK
        assert isinstance(resp.data, list)

    def test_get_available_ips(self, auth_client: APIClient):
        """GET /subnets/{id}/available-ips/ returns free IPs."""
        subnet = SubnetFactory(network="192.168.50.0/28")
        resp = auth_client.get(f"/api/v1/ipam/subnets/{subnet.pk}/available-ips/")
        assert resp.status_code == status.HTTP_200_OK
        assert "available" in resp.data
        assert len(resp.data["available"]) <= 14  # /28 has 14 hosts

    def test_retrieve_subnet_detail(self, auth_client: APIClient):
        """GET /subnets/{id}/ returns full details with IPs."""
        subnet = SubnetFactory(network="10.50.0.0/24")
        resp = auth_client.get(f"/api/v1/ipam/subnets/{subnet.pk}/")
        assert resp.status_code == status.HTTP_200_OK
        assert "ip_addresses" in resp.data
        assert resp.data["network"] == "10.50.0.0/24"

    def test_stats_endpoint(self, auth_client: APIClient):
        """GET /subnets/stats/ returns aggregated stats."""
        SubnetFactory.create_batch(5)
        resp = auth_client.get("/api/v1/ipam/subnets/stats/")
        assert resp.status_code == status.HTTP_200_OK
        assert "total_subnets" in resp.data
        assert "total_ips" in resp.data


# ---------------------------------------------------------------------------
# IPAddress API Tests
# ---------------------------------------------------------------------------

@pytest.mark.django_db
class TestIPAddressAPI:
    def test_create_ip_happy_path(self, auth_client: APIClient):
        """POST valid IP within subnet returns 201."""
        subnet = SubnetFactory(network="10.200.0.0/24")
        resp = auth_client.post(
            "/api/v1/ipam/ip-addresses/",
            {
                "address": "10.200.0.5",
                "subnet": subnet.pk,
                "vrf": subnet.vrf.pk,
                "status": "active",
            },
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert resp.data["address"] == "10.200.0.5"

    def test_create_ip_outside_subnet_rejected(self, auth_client: APIClient):
        """POST IP outside subnet CIDR must return 400."""
        subnet = SubnetFactory(network="10.200.0.0/24")
        resp = auth_client.post(
            "/api/v1/ipam/ip-addresses/",
            {
                "address": "192.168.1.1",
                "subnet": subnet.pk,
                "vrf": subnet.vrf.pk,
                "status": "active",
            },
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_list_ips_filtered_by_subnet(self, auth_client: APIClient):
        """GET /ip-addresses/?subnet={id} returns only IPs for that subnet."""
        subnet = SubnetFactory(network="10.30.0.0/24")
        IPAddress.objects.create(
            address="10.30.0.1", subnet=subnet,
            vrf=subnet.vrf, status=IPAddress.Status.ACTIVE
        )
        resp = auth_client.get(f"/api/v1/ipam/ip-addresses/?subnet={subnet.pk}")
        assert resp.status_code == status.HTTP_200_OK
        for ip in resp.data["results"]:
            assert ip["subnet"] == subnet.pk


# ---------------------------------------------------------------------------
# Audit Trail Tests
# ---------------------------------------------------------------------------

@pytest.mark.django_db
class TestAuditTrail:
    def test_audit_log_created_on_subnet_create(self, auth_client: APIClient):
        """Creating a subnet should generate a CREATE AuditLog entry."""
        initial_count = AuditLog.objects.filter(entity="Subnet", action="CREATE").count()
        vrf = VRFFactory()
        auth_client.post(
            "/api/v1/ipam/subnets/",
            {"network": "10.90.0.0/24", "vrf": vrf.pk, "status": "active"},
        )
        assert AuditLog.objects.filter(
            entity="Subnet", action="CREATE"
        ).count() == initial_count + 1

    def test_audit_log_immutable(self):
        """Attempting to update an AuditLog record must raise ValueError."""
        log = AuditLog.objects.create(
            action="CREATE", entity="Subnet", entity_id="1", payload={}
        )
        log.pk = log.pk  # already saved
        with pytest.raises(ValueError, match="immutable"):
            log.save()

    def test_audit_log_readable_via_api(self, auth_client: APIClient):
        """GET /api/v1/audit/logs/ must return the audit log list."""
        AuditLog.objects.create(
            action="CREATE", entity="Subnet", entity_id="1", payload={}
        )
        resp = auth_client.get("/api/v1/audit/logs/")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["count"] >= 1
