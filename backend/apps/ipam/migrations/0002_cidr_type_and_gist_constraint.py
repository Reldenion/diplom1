"""
Migration 0002 is a no-op placeholder.

All CIDR-related DDL (cidr type, btree_gist, GiST index, EXCLUDE constraint)
was consolidated into migration 0001 to avoid the varchar_pattern_ops
incompatibility when converting TEXT → cidr after table creation.
"""
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("ipam", "0001_initial"),
    ]

    operations = [
        # All DDL already applied in 0001_initial via RunSQL
    ]
