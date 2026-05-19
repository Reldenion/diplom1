"""
Management command: seed_data (ISP scenario)

РЎС†РµРЅР°СЂРёР№: РіРѕСЂРѕРґСЃРєРѕР№ РїСЂРѕРІР°Р№РґРµСЂ РґР»СЏ С„РёР·РёС‡РµСЃРєРёС… Р»РёС†.
РђСЂС…РёС‚РµРєС‚СѓСЂР°: РјР°РіРёСЃС‚СЂР°Р»СЊ (Core/Distribution/Access) + CGNAT + OOB + РРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂР°.
"""
import logging
from django.core.management.base import BaseCommand
from django.db import transaction
from apps.accounts.models import Role, User
from apps.ipam.models import IPAddress, Subnet, VLAN, VRF

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Seed ISP demo data"

    @transaction.atomic
    def handle(self, *args, **kwargs):
        self.stdout.write("Clearing existing data...")
        IPAddress.objects.all().delete()
        Subnet.objects.all().delete()
        VLAN.objects.all().delete()
        VRF.objects.all().delete()
        self.stdout.write(self.style.SUCCESS("  Cleared."))

        # в”Ђв”Ђ Users в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
        for username, role, is_su, pwd, first, dept in [
            ("admin",   Role.ADMIN,       True,  "Admin1234!",  "РђРґРјРёРЅРёСЃС‚СЂР°С‚РѕСЂ",   "РРў-РѕС‚РґРµР»"),
            ("neteng",  Role.NETWORK_ENG, False, "Neteng1234!", "РЎРµСЂРіРµР№",          "РћС‚РґРµР» СЃРµС‚Рё"),
            ("viewer",  Role.READ_ONLY,   False, "Viewer1234!", "РђРЅРЅР°",            "NOC"),
        ]:
            u, created = User.objects.get_or_create(username=username, defaults={
                "email": f"{username}@isp.local",
                "role": role, "is_staff": is_su, "is_superuser": is_su,
                "first_name": first, "department": dept,
            })
            if created:
                u.set_password(pwd); u.save()
        self.stdout.write(self.style.SUCCESS("  Users OK"))

        # в”Ђв”Ђ VRFs в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
        vrf_bb,  _ = VRF.objects.get_or_create(name="BACKBONE",       defaults={"rd": "65000:1",   "description": "РњР°РіРёСЃС‚СЂР°Р»СЊРЅР°СЏ СЃРµС‚СЊ (Core/Dist/Access)"})
        vrf_cg,  _ = VRF.objects.get_or_create(name="CGNAT",          defaults={"rd": "65000:100", "description": "РђР±РѕРЅРµРЅС‚СЃРєРёР№ РїСѓР» CGNAT (RFC 6598)"})
        vrf_mg,  _ = VRF.objects.get_or_create(name="MANAGEMENT",     defaults={"rd": "65000:200", "description": "OOB СѓРїСЂР°РІР»РµРЅРёРµ РѕР±РѕСЂСѓРґРѕРІР°РЅРёРµРј"})
        vrf_inf, _ = VRF.objects.get_or_create(name="INFRASTRUCTURE", defaults={"rd": "65000:300", "description": "РЎРµСЂРІРµСЂРЅР°СЏ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂР°"})
        self.stdout.write(self.style.SUCCESS("  VRFs OK"))

        # в”Ђв”Ђ VLANs в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
        def vlan(vid, name, status=VLAN.Status.ACTIVE):
            v, _ = VLAN.objects.get_or_create(vid=vid, defaults={"name": name, "status": status})
            return v

        vl_transit  = vlan(10,  "Transit-Uplink")
        vl_core     = vlan(20,  "Core-P2P")
        vl_dist     = vlan(30,  "Distribution-P2P")
        vl_access   = vlan(40,  "Access-P2P")
        vl_lo       = vlan(50,  "Loopbacks")
        vl_cgnat    = vlan(100, "CGNAT-Abonents")
        vl_mgmt     = vlan(200, "OOB-Management")
        vl_infra    = vlan(300, "Infrastructure")
        self.stdout.write(self.style.SUCCESS("  VLANs OK"))

        # в”Ђв”Ђ Subnets в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
        def sub(network, vrf, vlan_obj, status, parent_net, desc, tags=None):
            parent = subnets.get(parent_net)
            s, _ = Subnet.objects.get_or_create(network=network, vrf=vrf, defaults={
                "vlan": vlan_obj, "status": status, "parent": parent,
                "description": desc, "tags": tags or [],
            })
            subnets[network] = s
            return s

        subnets = {}

        # Container blocks (no VRF вЂ” exempt from GIST EXCLUDE)
        sub("10.0.0.0/8",      None, None,    "container", None,           "РњР°РіРёСЃС‚СЂР°Р»СЊРЅС‹Р№ СЃСѓРїРµСЂР±Р»РѕРє")
        sub("10.255.255.0/29", None, None,    "container", "10.0.0.0/8",  "Loopback-РїСѓР» РјР°СЂС€СЂСѓС‚РёР·Р°С‚РѕСЂРѕРІ")
        sub("100.64.0.0/10",   None, None,    "container", None,           "CGNAT СЃСѓРїРµСЂР±Р»РѕРє (RFC 6598)")
        sub("172.16.0.0/12",   None, None,    "container", None,           "РџСЂРёРІР°С‚РЅС‹Р№ СЃСѓРїРµСЂР±Р»РѕРє")

        # --- BACKBONE: P2P /30 Р»РёРЅРєРё ---
        sub("10.0.0.0/30",  vrf_bb, vl_transit, "active", "10.0.0.0/8", "Uplink в†’ РўРўРљ (РІС‹С€РµСЃС‚РѕСЏС‰РёР№ РїСЂРѕРІР°Р№РґРµСЂ)", ["transit","backbone"])
        sub("10.0.1.0/30",  vrf_bb, vl_core,    "active", "10.0.0.0/8", "Core-01 в†” Core-02",                   ["core","backbone"])
        sub("10.0.2.0/30",  vrf_bb, vl_dist,    "active", "10.0.0.0/8", "Core-01 в†” Dist-North",                ["distribution","backbone"])
        sub("10.0.3.0/30",  vrf_bb, vl_dist,    "active", "10.0.0.0/8", "Core-01 в†” Dist-South",                ["distribution","backbone"])
        sub("10.0.4.0/30",  vrf_bb, vl_dist,    "active", "10.0.0.0/8", "Core-02 в†” Dist-South (СЂРµР·РµСЂРІ)",       ["distribution","backbone"])
        sub("10.0.5.0/30",  vrf_bb, vl_access,  "active", "10.0.0.0/8", "Dist-North в†” Access-Centre",          ["access","backbone"])
        sub("10.0.6.0/30",  vrf_bb, vl_access,  "active", "10.0.0.0/8", "Dist-North в†” Access-North",           ["access","backbone"])
        sub("10.0.7.0/30",  vrf_bb, vl_access,  "active", "10.0.0.0/8", "Dist-South в†” Access-South",           ["access","backbone"])
        sub("10.0.8.0/30",  vrf_bb, vl_access,  "active", "10.0.0.0/8", "Dist-South в†” Access-West",            ["access","backbone"])

        # --- BACKBONE: Loopback /32 (РёСЃРїРѕР»СЊР·СѓСЋС‚ РІРµСЃСЊ Р°РґСЂРµСЃ вЂ” loopback) ---
        sub("10.255.255.1/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Core-Router-01 lo0",   ["loopback"])
        sub("10.255.255.2/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Core-Router-02 lo0",   ["loopback"])
        sub("10.255.255.3/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Dist-North lo0",        ["loopback"])
        sub("10.255.255.4/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Dist-South lo0",        ["loopback"])
        sub("10.255.255.5/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Access-Centre lo0",     ["loopback"])
        sub("10.255.255.6/32", vrf_bb, vl_lo, "active", "10.255.255.0/29", "Access-North lo0",      ["loopback"])

        # --- CGNAT: РђР±РѕРЅРµРЅС‚СЃРєРёРµ РїСѓР»С‹ РїРѕ СЂР°Р№РѕРЅР°Рј /14 ---
        sub("100.64.0.0/14", vrf_cg, vl_cgnat, "active", "100.64.0.0/10", "РђР±РѕРЅРµРЅС‚С‹ вЂ” РЎРµРІРµСЂРЅС‹Р№ СЂР°Р№РѕРЅ",  ["cgnat","residential"])
        sub("100.68.0.0/14", vrf_cg, vl_cgnat, "active", "100.64.0.0/10", "РђР±РѕРЅРµРЅС‚С‹ вЂ” Р’РѕСЃС‚РѕС‡РЅС‹Р№ СЂР°Р№РѕРЅ", ["cgnat","residential"])
        sub("100.72.0.0/14", vrf_cg, vl_cgnat, "active", "100.64.0.0/10", "РђР±РѕРЅРµРЅС‚С‹ вЂ” Р—Р°РїР°РґРЅС‹Р№ СЂР°Р№РѕРЅ",  ["cgnat","residential"])
        sub("100.76.0.0/14", vrf_cg, vl_cgnat, "active", "100.64.0.0/10", "РђР±РѕРЅРµРЅС‚С‹ вЂ” Р®Р¶РЅС‹Р№ СЂР°Р№РѕРЅ",     ["cgnat","residential"])

        # --- MANAGEMENT: OOB-СѓРїСЂР°РІР»РµРЅРёРµ ---
        sub("192.168.0.0/24",  vrf_mg, vl_mgmt, "active", "172.16.0.0/12", "OOB Management вЂ” СЃРµС‚РµРІРѕРµ РѕР±РѕСЂСѓРґРѕРІР°РЅРёРµ", ["management"])

        # --- INFRASTRUCTURE: РЎРµСЂРІРµСЂС‹ ---
        sub("172.16.1.0/24",  vrf_inf, vl_infra, "active", "172.16.0.0/12", "РЎРµСЂРІРµСЂРЅР°СЏ РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂР° (DNS/DHCP/AAA/NTP)", ["infrastructure"])

        self.stdout.write(self.style.SUCCESS(f"  {len(subnets)} subnets OK"))

        # в”Ђв”Ђ IP Addresses в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
        def ip(address, subnet_net, vrf, status, dns, assigned):
            s = subnets.get(subnet_net)
            if not s:
                return
            IPAddress.objects.get_or_create(address=address, vrf=vrf, defaults={
                "subnet": s, "status": status, "dns_name": dns, "assigned_to": assigned,
            })

        # P2P: Uplink Рє РўРўРљ (10.0.0.0/30)
        ip("10.0.0.1", "10.0.0.0/30", vrf_bb, "active", "ttk-pe.upstream",    "РўРўРљ PE-Router (РІС‹С€РµСЃС‚РѕСЏС‰РёР№)")
        ip("10.0.0.2", "10.0.0.0/30", vrf_bb, "active", "core-01-ge0-uplink",  "Core-Router-01 GE0/0/0")

        # P2P: Core-01 в†” Core-02 (10.0.1.0/30)
        ip("10.0.1.1", "10.0.1.0/30", vrf_bb, "active", "core-01-ge1",         "Core-Router-01 GE0/0/1")
        ip("10.0.1.2", "10.0.1.0/30", vrf_bb, "active", "core-02-ge0",         "Core-Router-02 GE0/0/0")

        # P2P: Core-01 в†” Dist-North (10.0.2.0/30)
        ip("10.0.2.1", "10.0.2.0/30", vrf_bb, "active", "core-01-ge2",         "Core-Router-01 GE0/0/2")
        ip("10.0.2.2", "10.0.2.0/30", vrf_bb, "active", "dist-north-ge0",      "Dist-North GE0/0/0")

        # P2P: Core-01 в†” Dist-South (10.0.3.0/30)
        ip("10.0.3.1", "10.0.3.0/30", vrf_bb, "active", "core-01-ge3",         "Core-Router-01 GE0/0/3")
        ip("10.0.3.2", "10.0.3.0/30", vrf_bb, "active", "dist-south-ge0",      "Dist-South GE0/0/0")

        # P2P: Core-02 в†” Dist-South (СЂРµР·РµСЂРІ) (10.0.4.0/30)
        ip("10.0.4.1", "10.0.4.0/30", vrf_bb, "reserved", "core-02-ge1",       "Core-Router-02 GE0/0/1")
        ip("10.0.4.2", "10.0.4.0/30", vrf_bb, "reserved", "dist-south-ge1",    "Dist-South GE0/0/1")

        # P2P: Dist-North в†” Access-Centre (10.0.5.0/30)
        ip("10.0.5.1", "10.0.5.0/30", vrf_bb, "active", "dist-north-ge1",      "Dist-North GE0/0/1")
        ip("10.0.5.2", "10.0.5.0/30", vrf_bb, "active", "access-centre-ge0",   "Access-Centre GE0/0/0")

        # P2P: Dist-North в†” Access-North (10.0.6.0/30)
        ip("10.0.6.1", "10.0.6.0/30", vrf_bb, "active", "dist-north-ge2",      "Dist-North GE0/0/2")
        ip("10.0.6.2", "10.0.6.0/30", vrf_bb, "active", "access-north-ge0",    "Access-North GE0/0/0")

        # P2P: Dist-South в†” Access-South (10.0.7.0/30)
        ip("10.0.7.1", "10.0.7.0/30", vrf_bb, "active", "dist-south-ge1",      "Dist-South GE0/0/1")
        ip("10.0.7.2", "10.0.7.0/30", vrf_bb, "active", "access-south-ge0",    "Access-South GE0/0/0")

        # P2P: Dist-South в†” Access-West (10.0.8.0/30)
        ip("10.0.8.1", "10.0.8.0/30", vrf_bb, "active", "dist-south-ge2",      "Dist-South GE0/0/2")
        ip("10.0.8.2", "10.0.8.0/30", vrf_bb, "active", "access-west-ge0",     "Access-West GE0/0/0")

        # Loopbacks /32 (РµРґРёРЅСЃС‚РІРµРЅРЅС‹Р№ Р°РґСЂРµСЃ == Р°РґСЂРµСЃ РїРѕРґСЃРµС‚Рё)
        ip("10.255.255.1", "10.255.255.1/32", vrf_bb, "active", "core-01.isp.local",    "Core-Router-01")
        ip("10.255.255.2", "10.255.255.2/32", vrf_bb, "active", "core-02.isp.local",    "Core-Router-02")
        ip("10.255.255.3", "10.255.255.3/32", vrf_bb, "active", "dist-north.isp.local", "Dist-North")
        ip("10.255.255.4", "10.255.255.4/32", vrf_bb, "active", "dist-south.isp.local", "Dist-South")
        ip("10.255.255.5", "10.255.255.5/32", vrf_bb, "active", "acc-centre.isp.local", "Access-Centre")
        ip("10.255.255.6", "10.255.255.6/32", vrf_bb, "active", "acc-north.isp.local",  "Access-North")

        # Management (192.168.0.0/24)
        for addr, dns, dev in [
            ("192.168.0.1",  "oob-gw",          "OOB-С€Р»СЋР· / L3-РєРѕРјРјСѓС‚Р°С‚РѕСЂ"),
            ("192.168.0.10", "core-01-mgmt",     "Core-Router-01 Management"),
            ("192.168.0.11", "core-02-mgmt",     "Core-Router-02 Management"),
            ("192.168.0.20", "dist-north-mgmt",  "Dist-North Management"),
            ("192.168.0.21", "dist-south-mgmt",  "Dist-South Management"),
            ("192.168.0.30", "acc-centre-mgmt",  "Access-Centre Management"),
            ("192.168.0.31", "acc-north-mgmt",   "Access-North Management"),
            ("192.168.0.32", "acc-south-mgmt",   "Access-South Management"),
            ("192.168.0.33", "acc-west-mgmt",    "Access-West Management"),
        ]:
            ip(addr, "192.168.0.0/24", vrf_mg, "active", dns, dev)

        # Infrastructure (172.16.1.0/24)
        for addr, dns, dev in [
            ("172.16.1.1",  "gw.infra",     "РЁР»СЋР· РёРЅС„СЂР°СЃС‚СЂСѓРєС‚СѓСЂС‹"),
            ("172.16.1.2",  "radius-1",     "RADIUS / AAA СЃРµСЂРІРµСЂ (FreeRADIUS)"),
            ("172.16.1.3",  "dns-1",        "РџРµСЂРІРёС‡РЅС‹Р№ DNS (BIND9)"),
            ("172.16.1.4",  "dns-2",        "Р’С‚РѕСЂРёС‡РЅС‹Р№ DNS (BIND9)"),
            ("172.16.1.5",  "dhcp-1",       "DHCP СЃРµСЂРІРµСЂ (ISC-DHCP)"),
            ("172.16.1.6",  "billing",      "Р‘РёР»Р»РёРЅРіРѕРІР°СЏ СЃРёСЃС‚РµРјР°"),
            ("172.16.1.7",  "nms",          "РњРѕРЅРёС‚РѕСЂРёРЅРі (Zabbix)"),
            ("172.16.1.8",  "ntp",          "NTP СЃРµСЂРІРµСЂ"),
            ("172.16.1.9",  "cgnat-gw",     "CGNAT-С€Р»СЋР· (NAT44)"),
            ("172.16.1.10", "syslog",       "Syslog СЃРµСЂРІРµСЂ"),
        ]:
            ip(addr, "172.16.1.0/24", vrf_inf, "active", dns, dev)

        total_ips = IPAddress.objects.count()
        self.stdout.write(self.style.SUCCESS(f"  {total_ips} IP addresses OK"))
        self.stdout.write(self.style.SUCCESS("\nSeed completed!"))
        self.stdout.write(
            "  admin  / Admin1234!\n"
            "  neteng / Neteng1234!\n"
            "  viewer / Viewer1234!\n"
        )

