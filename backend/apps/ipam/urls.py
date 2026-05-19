"""URL routing for IPAM app."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import IPAddressViewSet, SubnetViewSet, VLANViewSet, VRFViewSet

router = DefaultRouter()
router.register(r"vrfs", VRFViewSet, basename="vrf")
router.register(r"vlans", VLANViewSet, basename="vlan")
router.register(r"subnets", SubnetViewSet, basename="subnet")
router.register(r"ip-addresses", IPAddressViewSet, basename="ipaddress")

urlpatterns = [
    path("", include(router.urls)),
]
