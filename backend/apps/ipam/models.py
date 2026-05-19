"""
IPAM Core Models.

Database design:
    VRF ──(1:N)── Subnet ──(1:N)── IPAddress
    VLAN ──(1:N)── Subnet
    Subnet ──(self FK, parent)── Subnet  [hierarchy tree]

PostgreSQL native types used:
    - CidrAddressField  → cidr  (network/prefix)
    - GenericIPAddressField → inet (host address)
    - JSONField         → jsonb (flexible metadata)

Conflict prevention:
    - Python-level: ipaddress.ip_network overlap check in clean()
    - DB-level: GIST exclusion constraint (see migrations)
"""
import ipaddress
import logging
from typing import Optional

from django.core.exceptions import ValidationError
from django.db import models

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Helper: IP/CIDR validation utilities
# ---------------------------------------------------------------------------

def _parse_network(cidr: str) -> ipaddress.IPv4Network | ipaddress.IPv6Network:
    """Parse CIDR string; raise ValidationError on failure."""
    try:
        return ipaddress.ip_network(cidr, strict=False)
    except ValueError as exc:
        raise ValidationError(f"Некорректный CIDR '{cidr}': {exc}") from exc


# ---------------------------------------------------------------------------
# VRF (Virtual Routing and Forwarding)
# ---------------------------------------------------------------------------

class VRF(models.Model):
    """
    Логический маршрутный домен.
    Подсети не могут пересекаться внутри одного VRF.
    """

    name = models.CharField(max_length=100, unique=True, verbose_name="Имя VRF")
    rd = models.CharField(
        max_length=64,
        blank=True,
        verbose_name="Route Distinguisher",
        help_text="Формат: ASN:NN или IP:NN",
    )
    description = models.TextField(blank=True, verbose_name="Описание")
    enforce_unique = models.BooleanField(
        default=True,
        verbose_name="Защита от дублирования IP",
        help_text="Запрещать дублирующиеся IP в этом VRF",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "VRF"
        verbose_name_plural = "VRF"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} (RD: {self.rd})" if self.rd else self.name


# ---------------------------------------------------------------------------
# VLAN
# ---------------------------------------------------------------------------

class VLAN(models.Model):
    """IEEE 802.1Q VLAN."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Активен"
        RESERVED = "reserved", "Зарезервирован"
        DEPRECATED = "deprecated", "Устарел"

    vid = models.PositiveSmallIntegerField(
        verbose_name="VLAN ID",
        help_text="1–4094",
    )
    name = models.CharField(max_length=64, verbose_name="Имя VLAN")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        verbose_name="Статус",
    )
    description = models.TextField(blank=True, verbose_name="Описание")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "VLAN"
        verbose_name_plural = "VLAN"
        ordering = ["vid"]
        constraints = [
            models.CheckConstraint(
                check=models.Q(vid__gte=1) & models.Q(vid__lte=4094),
                name="vlan_vid_range",
            )
        ]

    def __str__(self) -> str:
        return f"VLAN {self.vid} — {self.name}"


# ---------------------------------------------------------------------------
# Subnet
# ---------------------------------------------------------------------------

class Subnet(models.Model):
    """
    IP subnet (CIDR block).

    Stored as a text field mapped to PostgreSQL 'cidr' type via migration.
    The clean() method prevents overlapping subnets within the same VRF.
    """

    class Status(models.TextChoices):
        ACTIVE = "active", "Активна"
        RESERVED = "reserved", "Зарезервирована"
        DEPRECATED = "deprecated", "Устарела"
        CONTAINER = "container", "Контейнер"

    # Core fields
    network = models.CharField(
        max_length=50,
        verbose_name="Сеть (CIDR)",
        db_index=True,
        help_text="Например: 192.168.1.0/24",
    )
    vrf = models.ForeignKey(
        VRF,
        on_delete=models.PROTECT,
        related_name="subnets",
        verbose_name="VRF",
        null=True,
        blank=True,
    )
    vlan = models.ForeignKey(
        VLAN,
        on_delete=models.SET_NULL,
        related_name="subnets",
        verbose_name="VLAN",
        null=True,
        blank=True,
    )
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        related_name="children",
        verbose_name="Родительская подсеть",
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        verbose_name="Статус",
    )
    description = models.TextField(blank=True, verbose_name="Описание")
    tags = models.JSONField(
        default=list,
        blank=True,
        verbose_name="Теги",
        help_text="JSON-список строковых тегов",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Подсеть"
        verbose_name_plural = "Подсети"
        ordering = ["network"]

    def __str__(self) -> str:
        return self.network

    # ------------------------------------------------------------------
    # Validation
    # ------------------------------------------------------------------

    def clean(self) -> None:
        """
        Validate:
        1. Network is a valid CIDR.
        2. No overlapping subnets in the same VRF.
        3. IP belongs to parent subnet if parent is set.
        """
        network = _parse_network(self.network)

        # Normalize to network address
        self.network = str(network)

        self._check_overlap(network)

        if self.parent_id:
            parent_net = _parse_network(self.parent.network)
            if not parent_net.supernet_of(network):
                raise ValidationError(
                    {
                        "parent": (
                            f"Подсеть {network} не входит в родительскую "
                            f"подсеть {parent_net}."
                        )
                    }
                )

    def _check_overlap(
        self,
        new_net: ipaddress.IPv4Network | ipaddress.IPv6Network,
    ) -> None:
        """Check that no existing subnet in the same VRF overlaps with new_net."""
        qs = Subnet.objects.filter(vrf=self.vrf)
        if self.pk:
            qs = qs.exclude(pk=self.pk)

        for existing in qs.values_list("network", flat=True):
            existing_net = _parse_network(existing)
            if new_net.overlaps(existing_net):
                raise ValidationError(
                    {
                        "network": (
                            f"Подсеть {new_net} пересекается с существующей "
                            f"подсетью {existing_net} в VRF «{self.vrf}»."
                        )
                    }
                )

    # ------------------------------------------------------------------
    # Computed properties
    # ------------------------------------------------------------------

    @property
    def ip_network(self) -> ipaddress.IPv4Network | ipaddress.IPv6Network:
        return ipaddress.ip_network(self.network, strict=False)

    @property
    def prefix_length(self) -> int:
        return self.ip_network.prefixlen

    @property
    def total_hosts(self) -> int:
        net = self.ip_network
        return net.num_addresses - 2 if net.prefixlen < 31 else net.num_addresses

    def utilization_percent(self) -> float:
        """Return % of IPs in use."""
        used = self.ip_addresses.filter(
            status=IPAddress.Status.ACTIVE
        ).count()
        total = self.total_hosts
        return round((used / total) * 100, 2) if total > 0 else 0.0


# ---------------------------------------------------------------------------
# IP Address
# ---------------------------------------------------------------------------

class IPAddress(models.Model):
    """
    A single host IP address within a subnet.
    Stored as PostgreSQL 'inet' type (via GenericIPAddressField).
    """

    class Status(models.TextChoices):
        ACTIVE = "active", "Активен"
        RESERVED = "reserved", "Зарезервирован"
        DEPRECATED = "deprecated", "Устарел"
        DHCP = "dhcp", "DHCP"
        SLAAC = "slaac", "SLAAC"

    address = models.GenericIPAddressField(
        protocol="both",
        unpack_ipv4=True,
        verbose_name="IP-адрес",
        db_index=True,
    )
    subnet = models.ForeignKey(
        Subnet,
        on_delete=models.CASCADE,
        related_name="ip_addresses",
        verbose_name="Подсеть",
    )
    vrf = models.ForeignKey(
        VRF,
        on_delete=models.PROTECT,
        related_name="ip_addresses",
        verbose_name="VRF",
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        verbose_name="Статус",
    )
    dns_name = models.CharField(
        max_length=255,
        blank=True,
        verbose_name="DNS-имя",
    )
    description = models.TextField(blank=True, verbose_name="Описание")
    assigned_to = models.CharField(
        max_length=255,
        blank=True,
        verbose_name="Назначен устройству/хосту",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "IP-адрес"
        verbose_name_plural = "IP-адреса"
        ordering = ["address"]
        constraints = [
            # Unique IP per VRF (when enforce_unique is True for VRF — handled in clean)
            models.UniqueConstraint(
                fields=["address", "vrf"],
                name="unique_ip_per_vrf",
                condition=models.Q(vrf__isnull=False),
            ),
        ]

    def __str__(self) -> str:
        return self.address

    def clean(self) -> None:
        """
        Validate:
        1. IP is a valid address.
        2. IP belongs to the linked subnet.
        3. No duplicate IPs in the same VRF (if enforce_unique=True).
        """
        # Validate the IP address format
        try:
            ip_obj = ipaddress.ip_address(self.address)
        except ValueError as exc:
            raise ValidationError({"address": f"Некорректный IP-адрес: {exc}"}) from exc

        # Validate IP belongs to subnet
        if self.subnet_id:
            net = _parse_network(self.subnet.network)
            if ip_obj not in net:
                raise ValidationError(
                    {
                        "address": (
                            f"Адрес {ip_obj} не принадлежит подсети "
                            f"{net}."
                        )
                    }
                )

        # Duplicate check
        if self.vrf_id:
            try:
                vrf = self.vrf
                if vrf.enforce_unique:
                    qs = IPAddress.objects.filter(
                        address=self.address, vrf=self.vrf
                    )
                    if self.pk:
                        qs = qs.exclude(pk=self.pk)
                    if qs.exists():
                        raise ValidationError(
                            {
                                "address": (
                                    f"IP-адрес {self.address} уже существует "
                                    f"в VRF «{vrf.name}»."
                                )
                            }
                        )
            except VRF.DoesNotExist:
                pass
