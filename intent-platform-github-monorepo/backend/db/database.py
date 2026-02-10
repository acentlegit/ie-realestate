
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import os

engine=create_engine(os.getenv("DATABASE_URL","postgresql://postgres:postgres@localhost/postgres"))
SessionLocal=sessionmaker(bind=engine)
