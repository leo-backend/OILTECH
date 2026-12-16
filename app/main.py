
from pathlib import Path

from fastapi import FastAPI, Depends, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db, SessionLocal
from app.models import Equipment
from app.seed import seed_equipment


from io import BytesIO
from datetime import datetime
from xml.sax.saxutils import escape

from fastapi.responses import StreamingResponse

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle
)

BASE_DIR = Path(__file__).resolve().parent.parent

app = FastAPI(
    title="OILTECH API",
    description="API калькулятора стоимости транспортной техники",
    version="1.0.0"
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        seed_equipment(db)
    finally:
        db.close()


app.mount(
    "/static",
    StaticFiles(directory=BASE_DIR / "static"),
    name="static"
)


@app.get("/")
def home():
    return FileResponse(BASE_DIR / "static" / "index.html")


@app.get("/api/equipment")
def get_equipment(db: Session = Depends(get_db)):
    return db.query(Equipment).all()


@app.get("/api/categories")
def get_categories(db: Session = Depends(get_db)):
    categories = (
        db.query(Equipment.category)
        .distinct()
        .all()
    )

    return [category[0] for category in categories]


@app.get("/api/equipment/{equipment_id}")
def get_equipment_by_id(
    equipment_id: int,
    db: Session = Depends(get_db)
):
    equipment = db.query(Equipment).filter(
        Equipment.id == equipment_id
    ).first()

    if equipment is None:
        raise HTTPException(
            status_code=404,
            detail="Оборудование не найдено"
        )

    return equipment


class OrderItem(BaseModel):
    equipment_id: int
    quantity: int = Field(gt=0, le=100)


class CalculateRequest(BaseModel):
    items: list[OrderItem]

class CustomerData(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    company: str = Field(min_length=2, max_length=150)
    phone: str = Field(min_length=5, max_length=30)
    email: str = Field(min_length=5, max_length=150)


class PdfOrderRequest(BaseModel):
    customer: CustomerData
    items: list[OrderItem]

@app.post("/api/calculate")
def calculate_order(
    request: CalculateRequest,
    db: Session = Depends(get_db)
):
    if not request.items:
        raise HTTPException(
            status_code=400,
            detail="Добавьте оборудование в заказ"
        )

    result = []
    total = 0

    for item in request.items:
        equipment = db.query(Equipment).filter(
            Equipment.id == item.equipment_id
        ).first()

        if equipment is None:
            raise HTTPException(
                status_code=404,
                detail=f"Оборудование с ID {item.equipment_id} не найдено"
            )

        subtotal = equipment.price * item.quantity
        total += subtotal

        result.append({
            "equipment_id": equipment.id,
            "name": equipment.name,
            "price": equipment.price,
            "quantity": item.quantity,
            "subtotal": subtotal
        })

    return {
        "items": result,
        "total": total,
        "currency": "RUB"
    }



def format_rub(amount: int) -> str:
    return f"{amount:,}".replace(",", " ") + " ₽"


def register_pdf_fonts():
    regular_font = Path("C:/Windows/Fonts/arial.ttf")
    bold_font = Path("C:/Windows/Fonts/arialbd.ttf")

    if not regular_font.exists() or not bold_font.exists():
        raise RuntimeError("Не найдены шрифты Arial")

    if "Arial" not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(
            TTFont("Arial", str(regular_font))
        )

    if "Arial-Bold" not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(
            TTFont("Arial-Bold", str(bold_font))
        )


@app.post("/api/orders/pdf")
def generate_order_pdf(
    request: PdfOrderRequest,
    db: Session = Depends(get_db)
):
    if not request.items:
        raise HTTPException(
            status_code=400,
            detail="Добавьте оборудование в заказ"
        )

    register_pdf_fonts()

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm
    )

    styles = getSampleStyleSheet()

    styles.add(ParagraphStyle(
    name="Company",
    fontName="Arial-Bold",
    fontSize=20,
    leading=25,
    textColor=colors.HexColor("#F97316"),
    spaceAfter=3
))

    styles.add(ParagraphStyle(
        name="MainTitle",
        fontName="Arial-Bold",
        fontSize=17,
        leading=23,
        textColor=colors.HexColor("#111820"),
        alignment=TA_CENTER,
        spaceBefore=15,
        spaceAfter=8
    ))

    styles.add(ParagraphStyle(
        name="Section",
        fontName="Arial-Bold",
        fontSize=11,
        leading=16,
        textColor=colors.HexColor("#111820"),
        spaceBefore=14,
        spaceAfter=8
    ))

    styles.add(ParagraphStyle(
        name="Regular",
        fontName="Arial",
        fontSize=9,
        leading=15
    ))

    styles.add(ParagraphStyle(
        name="Small",
        fontName="Arial",
        fontSize=8,
        leading=12,
        textColor=colors.HexColor("#64748B")
    ))

    elements = []

    customer = request.customer

    # Заголовок документа
    elements.append(Paragraph(
        "ТУНДРАТЕХ",
        styles["Company"]
    ))

    elements.append(Paragraph(
        "СПЕЦТЕХНИКА ДЛЯ НЕФТЕГАЗА",
        styles["Small"]
    ))

    elements.append(Spacer(1, 8))

    elements.append(Paragraph(
        "Предварительный расчёт стоимости заказа",
        styles["MainTitle"]
    ))

    elements.append(Paragraph(
        f"Дата формирования: {datetime.now().strftime('%d.%m.%Y %H:%M')}",
        styles["Regular"]
    ))

    # Информация о заказчике
    elements.append(Paragraph(
        "Информация о заказчике",
        styles["Section"]
    ))

    customer_data = [
        ["ФИО:", escape(customer.name)],
        ["Организация:", escape(customer.company)],
        ["Телефон:", escape(customer.phone)],
        ["Электронная почта:", escape(customer.email)]
    ]

    customer_table = Table(
        customer_data,
        colWidths=[45 * mm, 115 * mm]
    )

    customer_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, -1), "Arial"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 0), (0, -1),
         colors.HexColor("#64748B")),
        ("BACKGROUND", (0, 0), (-1, -1),
         colors.HexColor("#F1F5F9")),
        ("GRID", (0, 0), (-1, -1), 0.5,
         colors.HexColor("#CBD5E1")),
        ("PADDING", (0, 0), (-1, -1), 9),
    ]))

    elements.append(customer_table)

    # Таблица оборудования
    elements.append(Paragraph(
        "Состав заказа",
        styles["Section"]
    ))

    order_data = [
        ["№", "Наименование техники", "Цена", "Кол-во", "Сумма"]
    ]

    total = 0

    for index, item in enumerate(request.items, start=1):
        equipment = db.query(Equipment).filter(
            Equipment.id == item.equipment_id
        ).first()

        if equipment is None:
            raise HTTPException(
                status_code=404,
                detail=f"Оборудование с ID {item.equipment_id} не найдено"
            )

        subtotal = equipment.price * item.quantity
        total += subtotal

        order_data.append([
            str(index),
            Paragraph(
                escape(equipment.name),
                styles["Regular"]
            ),
            format_rub(equipment.price),
            str(item.quantity),
            format_rub(subtotal)
        ])

    order_table = Table(
        order_data,
        colWidths=[
            10 * mm,
            57 * mm,
            31 * mm,
            20 * mm,
            42 * mm
        ],
        repeatRows=1
    )

    order_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0),
         colors.HexColor("#263241")),
        ("TEXTCOLOR", (0, 0), (-1, 0),
         colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Arial-Bold"),
        ("FONTNAME", (0, 1), (-1, -1), "Arial"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5,
         colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (0, 0), (0, -1), "CENTER"),
        ("ALIGN", (2, 0), (-1, -1), "CENTER"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white,
            colors.HexColor("#F1F5F9")
        ]),
        ("PADDING", (0, 0), (-1, -1), 7),
    ]))

    elements.append(order_table)

    # Итоговая стоимость
    elements.append(Spacer(1, 15))

    total_table = Table(
        [[
            Paragraph(
                "<b>ИТОГОВАЯ СТОИМОСТЬ:</b>",
                styles["Regular"]
            ),
            Paragraph(
                f"<b>{format_rub(total)}</b>",
                styles["Regular"]
            )
        ]],
        colWidths=[105 * mm, 55 * mm]
    )

    total_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1),
         colors.HexColor("#FFF1E6")),
        ("TEXTCOLOR", (0, 0), (-1, -1),
         colors.HexColor("#EA580C")),
        ("ALIGN", (1, 0), (1, 0), "RIGHT"),
        ("PADDING", (0, 0), (-1, -1), 12),
    ]))

    elements.append(total_table)

    elements.append(Spacer(1, 20))

    elements.append(Paragraph(
        "Данный документ носит информационный характер. "
        "Расчёт не является публичной офертой и не подтверждает "
        "оформление заказа.",
        styles["Small"]
    ))

    document.build(elements)

    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition":
                'attachment; filename="oiltech_order.pdf"'
        }
    )
