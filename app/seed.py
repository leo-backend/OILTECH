
from sqlalchemy.orm import Session

from app.models import Equipment


EQUIPMENT_DATA = [
    {
        "name": "Вездеход «Тундра-420»",
        "category": "Вездеходы",
        "description": "Полноприводный вездеход для перевозки персонала и грузов по бездорожью.",
        "price": 12400000,
        "status": "Новинка",
        "payload": 3500,
        "drive": "6x6",
    },
    {
        "name": "Вездеход «Тундра-520»",
        "category": "Вездеходы",
        "description": "Тяжёлый вездеход для эксплуатации в условиях нефтяных месторождений.",
        "price": 15800000,
        "status": "В наличии",
        "payload": 5000,
        "drive": "8x8",
    },
    {
        "name": "Вездеход «Тундра-620»",
        "category": "Вездеходы",
        "description": "Многоцелевой вездеход для транспортировки оборудования по труднопроходимой местности.",
        "price": 18200000,
        "status": "В наличии",
        "payload": 6000,
        "drive": "8x8",
    },
    {
        "name": "Тягач «Север-740»",
        "category": "Тягачи",
        "description": "Седельный тягач для перевозки тяжёлых грузов на большие расстояния.",
        "price": 9700000,
        "status": "Под заказ",
        "payload": 20000,
        "drive": "6x4",
    },
    {
        "name": "Тягач «Север-860»",
        "category": "Тягачи",
        "description": "Тяжёлый полноприводный тягач для транспортировки специальной техники.",
        "price": 13500000,
        "status": "В наличии",
        "payload": 25000,
        "drive": "6x6",
    },
    {
        "name": "Автобус вахтовый «Север-24»",
        "category": "Спецтехника",
        "description": "Вахтовый автобус для доставки сотрудников к местам проведения работ.",
        "price": 6800000,
        "status": "В наличии",
        "payload": 3000,
        "drive": "6x6",
    },
    {
        "name": "Автокран «Мастер-25»",
        "category": "Спецтехника",
        "description": "Автомобильный кран для выполнения погрузочных и монтажных работ.",
        "price": 11200000,
        "status": "Под заказ",
        "payload": 25000,
        "drive": "6x6",
    },
    {
        "name": "Топливозаправщик «ТК-12»",
        "category": "Спецтехника",
        "description": "Специализированный автомобиль для транспортировки топлива.",
        "price": 8400000,
        "status": "В наличии",
        "payload": 12000,
        "drive": "6x6",
    },
]


def seed_equipment(db: Session):
    if db.query(Equipment).count() > 0:
        return

    equipment = [
        Equipment(**item)
        for item in EQUIPMENT_DATA
    ]

    db.add_all(equipment)
    db.commit()
