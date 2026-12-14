"""
ShopSense mutation authorization security test.

SAFE BY DESIGN:
- Sends only mutation requests that must be rejected (401/403).
- Never sends an authorized mutation.
- Does not create, update, or delete products, stock, transactions, or warehouses.
- Run from repository root: python mutation_security_test.py
"""
import getpass
import json
import sys
from types import SimpleNamespace
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

BASE_URL = input("API base URL [http://127.0.0.1:8000]: ").strip() or "http://127.0.0.1:8000"
BASE_URL = BASE_URL.rstrip("/")
TIMEOUT = 20
passed = failed = skipped = 0


def report(label, ok, detail=""):
    global passed, failed
    print(f"[{'PASS' if ok else 'FAIL'}] {label}" + (f" — {detail}" if detail else ""))
    if ok:
        passed += 1
    else:
        failed += 1


def skip(label, detail):
    global skipped
    skipped += 1
    print(f"[SKIP] {label} — {detail}")


def request(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = Request(f"{BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        res = urlopen(req, timeout=TIMEOUT)
    except HTTPError as exc:
        res = exc
    raw = res.read().decode("utf-8", errors="replace")
    return SimpleNamespace(status_code=res.status, text=raw)


def login(label):
    print(f"\n{label} account")
    email = input("Email: ").strip()
    password = getpass.getpass("Password: ")
    try:
        res = request("POST", "/auth/login", payload={"email": email, "password": password})
        if res.status_code != 200:
            report(f"{label} login", False, f"HTTP {res.status_code}: {res.text[:200]}")
            return None
        data = json.loads(res.text)
        token = data.get("access_token")
        role = (data.get("user") or {}).get("role")
        if not token or role != label.lower():
            report(f"{label} login", False, f"unexpected role={role}")
            return None
        report(f"{label} login", True, f"role={role}")
        return token
    except (URLError, TimeoutError, ValueError) as exc:
        report(f"{label} login", False, str(exc))
        return None


def expect_rejected(label, method, path, token, payload, expected=(401, 403)):
    try:
        res = request(method, path, token, payload)
        # A 2xx response means a supposedly forbidden mutation may have happened.
        report(label, res.status_code in expected,
               f"HTTP {res.status_code}; expected {expected}" +
               (f"; response={res.text[:180]}" if res.status_code not in expected else ""))
    except (URLError, TimeoutError) as exc:
        report(label, False, str(exc))


def main():
    global passed, failed, skipped
    print("\nShopSense MUTATION AUTHORIZATION TEST")
    print("Safety: only unauthorized/forbidden mutation attempts are sent.")
    print("No authorized write operation is performed.")

    admin_token = login("Admin")
    vendor_token = login("Vendor")
    if not admin_token or not vendor_token:
        print("\nCannot continue without both valid accounts.")
        return 2

    # Read-only discovery used only to construct requests that must be rejected.
    try:
        products_res = request("GET", "/products/", admin_token)
        vendor_products_res = request("GET", "/products/", vendor_token)
        if products_res.status_code != 200 or vendor_products_res.status_code != 200:
            skip("Cross-vendor mutation probes", "Could not read product catalog")
            admin_products, vendor_products = [], []
        else:
            admin_products = json.loads(products_res.text)
            vendor_products = json.loads(vendor_products_res.text)
    except (URLError, TimeoutError, ValueError) as exc:
        print(f"Read-only product discovery failed: {exc}")
        return 2

    owned_ids = {str(p.get("_id")) for p in vendor_products}
    foreign = next((p for p in admin_products
                    if str(p.get("_id")) not in owned_ids
                    and p.get("vendor_id") is not None), None)
    own = vendor_products[0] if vendor_products else None

    print("\n--- Unauthenticated mutation rejection ---")
    expect_rejected("Unauthenticated product create is blocked", "POST", "/products/", None, {})
    expect_rejected("Unauthenticated product update is blocked", "PATCH", "/products/000000000000000000000000", None, {})
    expect_rejected("Unauthenticated stock adjustment is blocked", "PATCH", "/inventory/invalid/adjust", None, {})
    expect_rejected("Unauthenticated transaction create is blocked", "POST", "/transactions/", None, {})
    expect_rejected("Unauthenticated warehouse create is blocked", "POST", "/warehouses/", None, {})
    expect_rejected("Unauthenticated stock allocation is blocked", "POST", "/warehouses/allocate-stock", None, {})
    expect_rejected("Unauthenticated stock transfer is blocked", "POST", "/warehouses/transfer-stock", None, {})

    print("\n--- Vendor cross-vendor mutation rejection ---")
    if not foreign:
        skip("Cross-vendor product update/delete/stock/transaction checks",
             "No foreign product with vendor_id was available")
    else:
        foreign_id = str(foreign.get("_id"))
        foreign_vendor_id = str(foreign.get("vendor_id"))
        category_id = str(foreign.get("category_id") or "")
        product_payload = {
            "name": str(foreign.get("name") or "Security Test Product"),
            "description": foreign.get("description"),
            "price": float(foreign.get("price") or 1),
            "category": str(foreign.get("category") or "Security Test"),
            "category_id": category_id or None,
            "vendor_id": foreign_vendor_id,
            "stock_quantity": int(foreign.get("stock_quantity") or 0),
        }
        expect_rejected("Vendor cannot update another vendor's product",
                        "PATCH", f"/products/{foreign_id}", vendor_token, product_payload)
        expect_rejected("Vendor cannot delete another vendor's product",
                        "DELETE", f"/products/{foreign_id}", vendor_token, None)
        expect_rejected("Vendor cannot adjust another vendor's stock",
                        "PATCH", f"/inventory/{foreign_id}/adjust", vendor_token,
                        {"quantity": 1, "action": "restock"})
        expect_rejected("Vendor cannot create a product for another vendor",
                        "POST", "/products/", vendor_token, product_payload)

        # Product and vendor IDs deliberately match each other. The endpoint
        # should reach the vendor-ownership guard and reject before stock changes.
        expect_rejected("Vendor cannot record a transaction for another vendor's product",
                        "POST", "/transactions/", vendor_token,
                        {"product_id": foreign_id, "vendor_id": foreign_vendor_id,
                         "quantity": 1, "unit_price": float(foreign.get("price") or 1),
                         "customer_id": "security_probe_nonexistent", "payment_status": "completed"})

    print("\n--- Vendor warehouse mutation rejection ---")
    expect_rejected("Vendor cannot create a warehouse", "POST", "/warehouses/", vendor_token,
                    {"name": "Security Probe Warehouse", "location": "Test",
                     "vendor_id": "000000000000000000000000"})
    expect_rejected("Vendor cannot allocate warehouse stock", "POST",
                    "/warehouses/allocate-stock", vendor_token,
                    {"product_id": "000000000000000000000000",
                     "warehouse_id": "000000000000000000000000", "quantity": 1})
    expect_rejected("Vendor cannot transfer warehouse stock", "POST",
                    "/warehouses/transfer-stock", vendor_token,
                    {"product_id": "000000000000000000000000",
                     "source_warehouse_id": "000000000000000000000000",
                     "destination_warehouse_id": "000000000000000000000001",
                     "quantity": 1})

    print("\n--- Summary ---")
    print(f"Passed: {passed} | Failed: {failed} | Skipped: {skipped}")
    if failed:
        print("STOP: at least one forbidden mutation was not rejected. Do not repeat that request.")
        print("Inspect the reported endpoint before any further testing.")
        return 1
    print("All attempted forbidden mutations were rejected. No authorized writes were sent.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
