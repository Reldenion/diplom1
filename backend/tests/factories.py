"""
Factory Boy factories for IPAM test fixtures.
Provides realistic, randomized test data.
"""
import factory
from factory.django import DjangoModelFactory

from apps.accounts.models import Role, User
from apps.ipam.models import IPAddress, Subnet, VLAN, VRF


class UserFactory(DjangoModelFactory):
    class Meta:
        model = User

    username = factory.Sequence(lambda n: f"user_{n}")
    email = factory.LazyAttribute(lambda o: f"{o.username}@ipam.local")
    first_name = factory.Faker("first_name", locale="ru_RU")
    last_name = factory.Faker("last_name", locale="ru_RU")
    role = Role.NETWORK_ENG
    is_active = True

    @classmethod
    def _create(cls, model_class, *args, **kwargs):
        kwargs.setdefault("password", "testpass123!")
        manager = cls._get_manager(model_class)
        return manager.create_user(*args, **kwargs)


class AdminUserFactory(UserFactory):
    role = Role.ADMIN
    is_staff = True
    is_superuser = True


class ReadOnlyUserFactory(UserFactory):
    role = Role.READ_ONLY


class VRFFactory(DjangoModelFactory):
    class Meta:
        model = VRF

    name = factory.Sequence(lambda n: f"VRF-{n}")
    rd = factory.Sequence(lambda n: f"65000:{n}")
    description = factory.Faker("sentence", locale="ru_RU")
    enforce_unique = True


class VLANFactory(DjangoModelFactory):
    class Meta:
        model = VLAN

    vid = factory.Sequence(lambda n: (n % 4093) + 1)
    name = factory.Sequence(lambda n: f"VLAN-{n}")
    status = VLAN.Status.ACTIVE
    description = factory.Faker("sentence", locale="ru_RU")


class SubnetFactory(DjangoModelFactory):
    class Meta:
        model = Subnet

    network = factory.Sequence(lambda n: f"10.{n // 256}.{n % 256}.0/24")
    vrf = factory.SubFactory(VRFFactory)
    vlan = factory.SubFactory(VLANFactory)
    status = Subnet.Status.ACTIVE
    description = factory.Faker("sentence", locale="ru_RU")
    tags = factory.List([factory.Faker("word", locale="ru_RU")])


class IPAddressFactory(DjangoModelFactory):
    class Meta:
        model = IPAddress

    address = factory.LazyAttribute(
        lambda o: str(
            list(__import__("ipaddress").ip_network(o.subnet.network, strict=False).hosts())[0]
        )
    )
    subnet = factory.SubFactory(SubnetFactory)
    vrf = factory.LazyAttribute(lambda o: o.subnet.vrf)
    status = IPAddress.Status.ACTIVE
    dns_name = factory.Sequence(lambda n: f"host-{n}.ipam.local")
