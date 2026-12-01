from dataclasses import dataclass


@dataclass(frozen=True)
class Item:
    sku: str
    price_cents: int
    quantity: int


def total_value(items: list[Item]) -> int:
    """Valor total do estoque em centavos: soma de preço x quantidade."""
    return sum(i.price_cents * i.quantity for i in items)
