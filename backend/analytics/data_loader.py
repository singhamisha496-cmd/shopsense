
import os
import pandas as pd


DATA_FILE = os.path.join(
    os.path.dirname(os.path.dirname(__file__)),
    "data",
    "transactions_100k.csv"
)


def load_transactions():
    df = pd.read_csv(
        DATA_FILE,
        low_memory=False
    )
    return df


def revenue_kpi(df):
    return df["sales"].sum()


def avg_sales(df):
    return df["sales"].mean()


def top_vendor(df):
    return df.groupby("vendor")["sales"].sum().idxmax()
