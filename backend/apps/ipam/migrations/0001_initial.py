"""
Combined initial migration for IPAM — clean PostgreSQL-native types.

Strategy:
  - VRF, VLAN: standard Django CreateModel
  - Subnet: created via SeparateDatabaseAndState with native 'cidr' type
  - btree_gist + GiST index on network for fast IP containment queries
  - Overlap validation is performed in Subnet.clean() at the Python level
    (checking siblings — subnets with the same parent/VRF that are NOT
    parent/child of each other). A DB-level EXCLUDE is intentionally
    omitted because legitimate hierarchical nesting (parent contains child)
    would trigger it; Python validation provides the correct semantic check.
"""
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        # ── VRF ──────────────────────────────────────────────────────────────
        migrations.CreateModel(
            name="VRF",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100, unique=True, verbose_name="Имя VRF")),
                ("rd", models.CharField(blank=True, max_length=64, verbose_name="Route Distinguisher")),
                ("description", models.TextField(blank=True, verbose_name="Описание")),
                ("enforce_unique", models.BooleanField(default=True, verbose_name="Защита от дублирования IP")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"verbose_name": "VRF", "verbose_name_plural": "VRF", "ordering": ["name"]},
        ),

        # ── VLAN ─────────────────────────────────────────────────────────────
        migrations.CreateModel(
            name="VLAN",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("vid", models.PositiveSmallIntegerField(verbose_name="VLAN ID")),
                ("name", models.CharField(max_length=64, verbose_name="Имя VLAN")),
                ("status", models.CharField(
                    choices=[("active", "Активен"), ("reserved", "Зарезервирован"), ("deprecated", "Устарел")],
                    default="active", max_length=20, verbose_name="Статус",
                )),
                ("description", models.TextField(blank=True, verbose_name="Описание")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"verbose_name": "VLAN", "verbose_name_plural": "VLAN", "ordering": ["vid"]},
        ),
        migrations.AddConstraint(
            model_name="vlan",
            constraint=models.CheckConstraint(
                check=models.Q(vid__gte=1) & models.Q(vid__lte=4094),
                name="vlan_vid_range",
            ),
        ),

        # ── Subnet (native cidr via SeparateDatabaseAndState) ─────────────────
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql="""
                        CREATE EXTENSION IF NOT EXISTS btree_gist;

                        CREATE TABLE ipam_subnet (
                            id          bigserial    PRIMARY KEY,
                            network     cidr         NOT NULL,
                            vrf_id      bigint       REFERENCES ipam_vrf(id)    ON DELETE RESTRICT,
                            vlan_id     bigint       REFERENCES ipam_vlan(id)   ON DELETE SET NULL,
                            parent_id   bigint       REFERENCES ipam_subnet(id) ON DELETE SET NULL,
                            status      varchar(20)  NOT NULL DEFAULT 'active',
                            description text         NOT NULL DEFAULT '',
                            tags        jsonb        NOT NULL DEFAULT '[]',
                            created_at  timestamptz  NOT NULL DEFAULT now(),
                            updated_at  timestamptz  NOT NULL DEFAULT now()
                        );

                        -- GiST index enables fast subnet containment queries:
                        --   WHERE '10.0.0.5' << network   (find containing subnet)
                        --   WHERE network && '192.168.0.0/16'  (find overlapping subnets)
                        CREATE INDEX ipam_subnet_network_idx
                            ON ipam_subnet USING gist (network inet_ops);

                        -- Note: No EXCLUDE constraint here — hierarchical nesting is valid
                        -- (parent 10.0.0.0/8 overlaps with child 10.0.0.0/24 intentionally).
                        -- Overlap detection at the SAME LEVEL is enforced in Subnet.clean().
                    """,
                    reverse_sql="DROP TABLE IF EXISTS ipam_subnet CASCADE;",
                ),
            ],
            state_operations=[
                migrations.CreateModel(
                    name="Subnet",
                    fields=[
                        ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                        ("network", models.CharField(max_length=50, verbose_name="Сеть (CIDR)")),
                        ("vrf", models.ForeignKey(
                            blank=True, null=True,
                            on_delete=django.db.models.deletion.PROTECT,
                            related_name="subnets", to="ipam.vrf", verbose_name="VRF",
                        )),
                        ("vlan", models.ForeignKey(
                            blank=True, null=True,
                            on_delete=django.db.models.deletion.SET_NULL,
                            related_name="subnets", to="ipam.vlan", verbose_name="VLAN",
                        )),
                        ("parent", models.ForeignKey(
                            blank=True, null=True,
                            on_delete=django.db.models.deletion.SET_NULL,
                            related_name="children", to="ipam.subnet",
                            verbose_name="Родительская подсеть",
                        )),
                        ("status", models.CharField(
                            choices=[("active", "Активна"), ("reserved", "Зарезервирована"),
                                     ("deprecated", "Устарела"), ("container", "Контейнер")],
                            default="active", max_length=20, verbose_name="Статус",
                        )),
                        ("description", models.TextField(blank=True, verbose_name="Описание")),
                        ("tags", models.JSONField(blank=True, default=list, verbose_name="Теги")),
                        ("created_at", models.DateTimeField(auto_now_add=True)),
                        ("updated_at", models.DateTimeField(auto_now=True)),
                    ],
                    options={
                        "verbose_name": "Подсеть",
                        "verbose_name_plural": "Подсети",
                        "ordering": ["network"],
                    },
                ),
            ],
        ),

        # ── IPAddress ─────────────────────────────────────────────────────────
        migrations.CreateModel(
            name="IPAddress",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("address", models.GenericIPAddressField(
                    protocol="both", unpack_ipv4=True, db_index=True, verbose_name="IP-адрес",
                )),
                ("subnet", models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name="ip_addresses", to="ipam.subnet", verbose_name="Подсеть",
                )),
                ("vrf", models.ForeignKey(
                    blank=True, null=True,
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="ip_addresses", to="ipam.vrf", verbose_name="VRF",
                )),
                ("status", models.CharField(
                    choices=[("active", "Активен"), ("reserved", "Зарезервирован"),
                             ("deprecated", "Устарел"), ("dhcp", "DHCP"), ("slaac", "SLAAC")],
                    default="active", max_length=20, verbose_name="Статус",
                )),
                ("dns_name", models.CharField(blank=True, max_length=255, verbose_name="DNS-имя")),
                ("description", models.TextField(blank=True, verbose_name="Описание")),
                ("assigned_to", models.CharField(blank=True, max_length=255, verbose_name="Назначен устройству/хосту")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "IP-адрес",
                "verbose_name_plural": "IP-адреса",
                "ordering": ["address"],
            },
        ),
        migrations.AddConstraint(
            model_name="ipaddress",
            constraint=models.UniqueConstraint(
                condition=models.Q(vrf__isnull=False),
                fields=["address", "vrf"],
                name="unique_ip_per_vrf",
            ),
        ),
    ]
