
from pymongo import MongoClient
from app.config import config

MONGO_URL = config.MONGO_URI

client = MongoClient(MONGO_URL, serverSelectionTimeoutMS=10000)

db = client[config.DATABASE_NAME]


def check_database_connection():
    try:
        client.admin.command("ping")
        print("MongoDB connected successfully!")
        return True
    except Exception as error:
        print(f"MongoDB connection failed: {error}")
        return False
