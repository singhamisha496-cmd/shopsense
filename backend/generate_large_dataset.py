
import os
import pandas as pd
import numpy as np

ROWS = 100000

np.random.seed(42)

data = {
    "transaction_id": np.arange(1, ROWS + 1),
    "product_id": np.random.randint(1000, 2000, ROWS),
    "sales": np.random.randint(100, 5000, ROWS),
    "vendor": np.random.randint(1, 500, ROWS),
    "quantity": np.random.randint(1, 10, ROWS),
}

df = pd.DataFrame(data)

os.makedirs("data", exist_ok=True)

df.to_csv("data/transactions_100k.csv", index=False)

print("Dataset Generated Successfully!")
print(f"Total Transactions: {len(df)}")
print("File: data/transactions_100k.csv")
