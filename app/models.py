
from sqlalchemy import Column, Integer, String, Text, Boolean

from app.database import Base


class Equipment(Base):
    __tablename__ = "equipment"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    category = Column(String(100), nullable=False)
    description = Column(Text, nullable=False)

    price = Column(Integer, nullable=False)

    status = Column(String(50), default="В наличии")
    payload = Column(Integer)
    drive = Column(String(50))
    is_available = Column(Boolean, default=True)
