from sqlalchemy import Column,Date,DateTime,String,BigInteger,Integer,CheckConstraint
from app.db.base import Base
class AnalyticsDaily(Base):
    __tablename__='analytics_daily'
    day=Column(Date,primary_key=True)
    metric=Column(String(32),primary_key=True)
    feature=Column(String(20),primary_key=True)
    channel=Column(String(12),primary_key=True)
    count=Column(BigInteger,nullable=False)
    __table_args__=(CheckConstraint('count >= 0'),)
class AnalyticsCoverage(Base):
    __tablename__='analytics_coverage'
    id=Column(Integer,primary_key=True)
    started_at=Column(DateTime,nullable=False)
    __table_args__=(CheckConstraint('id = 1'),)
