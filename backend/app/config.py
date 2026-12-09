
import os


class Config:
    PROJECT_NAME = "ShopSense"
    VERSION = "1.0.0"

    # Existing MongoDB configuration
    MONGO_URI = os.getenv(
        "MONGO_URI",
        "mongodb://localhost:27017"
    )

    DATABASE_NAME = os.getenv(
        "DATABASE_NAME",
        "shopsense"
    )

    # Analytics configuration
    FORECAST_MODEL = "models/forecast.pkl"
    RECOMMENDER_MODEL = "models/recommender.pkl"

    MAX_RECORDS = 100000

    ENVIRONMENT = os.getenv("ENVIRONMENT", "development")


config = Config()
