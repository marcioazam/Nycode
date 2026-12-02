from inventory import Item, total_value


def test_total_value() -> None:
    assert total_value([Item("a", 150, 2), Item("b", 100, 3)]) == 600
