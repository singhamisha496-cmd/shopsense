"""
ShopSense read-only security smoke test.
Run from the repository root:
    python security_smoke_test.py
Only performs login and GET requests; it does not modify database records.
Uses Python standard library only.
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
passed = 0
failed = 0
skipped = 0


def report(label, ok, detail=""):
    global passed, failed
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {label}" + (f" — {detail}" if detail else ""))
    if ok:
        passed += 1
    else:
        failed += 1


def skip(label, detail):
    global skipped
    skipped += 1
    print(f"[SKIP] {label} — {detail}")


def api_request(method, path, token=None, payload=None):
    headers = {"Accept": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    request = Request(f"{BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        response = urlopen(request, timeout=TIMEOUT)
    except HTTPError as exc:
        response = exc
    raw = response.read().decode("utf-8", errors="replace")
    return SimpleNamespace(
        status_code=response.status,
        text=raw,
        json=lambda: json.loads(raw),
    )


def login(label):
    print(f"\n{label} account")
    email = input("Email: ").strip()
    password = getpass.getpass("Password: ")
    try:
        response = api_request(
            "POST", "/auth/login",
            payload={"email": email, "password": password},
        )
        if response.status_code != 200:
            report(f"{label} login", False,
                   f"HTTP {response.status_code}: {response.text[:250]}")
            return None
        data = response.json()
        token = data.get("access_token")
        role = (data.get("user") or {}).get("role")
        if not token:
            report(f"{label} login", False, "Login response did not contain access_token")
            return None
        report(f"{label} login", role == label.lower(), f"role={role}")
        if role != label.lower():
            return None
        return {"token": token, "user": data.get("user") or {}}
    except (URLError, TimeoutError, ValueError) as exc:
        report(f"{label} login", False, str(exc))
        return None


def get(path, token=None):
    return api_request("GET", path, token=token)


def check_get(label, path, token, expected=(200,)):
    try:
        response = get(path, token)
        report(label, response.status_code in expected,
               f"HTTP {response.status_code}; expected {expected}")
        return response
    except (URLError, TimeoutError) as exc:
        report(label, False, str(exc))
        return None


def main():
    global passed, failed, skipped
    print("\nShopSense SECURITY SMOKE TEST (read-only)")
    print("No stock, orders, transactions, warehouses, or CTR events will be changed.")

    admin = login("Admin")
    vendor = login("Vendor")
    if not admin or not vendor:
        print("\nCannot continue without valid admin and vendor logins.")
        return 2

    at = admin["token"]
    vt = vendor["token"]

    print("\n--- Unauthenticated access checks ---")
    check_get("Products reject unauthenticated request", "/products/", None, (401, 403))
    check_get("Inventory rejects unauthenticated request", "/inventory/", None, (401, 403))
    check_get("Transactions reject unauthenticated request", "/transactions/", None, (401, 403))
    check_get("Vendor analytics reject unauthenticated request",
              "/analytics/customer-analytics", None, (401, 403))

    print("\n--- Admin read access ---")
    admin_products_response = check_get("Admin can list all products", "/products/", at)
    check_get("Admin can read inventory", "/inventory/", at)
    check_get("Admin can read transactions", "/transactions/", at)
    check_get("Admin can read sales summary", "/analytics/sales-summary", at)
    check_get("Admin can read top products", "/analytics/top-products", at)
    check_get("Admin can read inventory turnover", "/analytics/inventory-turnover", at)
    admin_warehouses_response = check_get("Admin can read warehouses", "/warehouses/", at)
    check_get("Admin can read customer analytics", "/customers/analytics", at)
    check_get("Admin can read customer segmentation", "/customers/segmentation", at)

    admin_products = []
    if admin_products_response is not None and admin_products_response.status_code == 200:
        try:
            admin_products = admin_products_response.json()
        except ValueError:
            skip("Cross-vendor product checks", "Admin product response was not JSON")

    if admin_products:
        sample_id = str(admin_products[0].get("_id") or "")
        if sample_id:
            check_get("Admin can read product forecast", f"/forecasting/{sample_id}", at)
            check_get("Admin can read product recommendations", f"/recommendations/{sample_id}", at)
            check_get("Admin can read product CTR", f"/ctr/analytics/{sample_id}", at)
        else:
            skip("Admin product-specific checks", "Could not read product ID")
    else:
        skip("Admin product-specific checks", "No products returned")

    if admin_warehouses_response is not None and admin_warehouses_response.status_code == 200:
        try:
            warehouse_data = admin_warehouses_response.json().get("warehouses", [])
            if warehouse_data:
                warehouse_id = str(warehouse_data[0].get("_id") or "")
                if warehouse_id:
                    check_get("Admin can read warehouse inventory",
                              f"/warehouses/{warehouse_id}/inventory", at)
                else:
                    skip("Warehouse inventory read", "Could not read warehouse ID")
            else:
                skip("Warehouse inventory read", "No warehouses exist yet")
        except (ValueError, AttributeError):
            skip("Warehouse inventory read", "Warehouse response format was unexpected")

    print("\n--- Vendor read access and isolation ---")
    vendor_products_response = check_get("Vendor can list own products", "/products/", vt)
    check_get("Vendor can read own inventory", "/inventory/", vt)
    check_get("Vendor can read own transactions", "/transactions/", vt)
    check_get("Vendor can read own customer analytics",
              "/analytics/customer-analytics", vt)
    check_get("Vendor can read own customer segmentation",
              "/analytics/customer-segmentation", vt)
    check_get("Vendor can read low-stock alerts", "/inventory/low-stock", vt)
    check_get("Vendor can read reorder recommendations",
              "/inventory/reorder-recommendations", vt)

    check_get("Vendor is blocked from marketplace sales summary",
              "/analytics/sales-summary", vt, (403,))
    check_get("Vendor is blocked from marketplace top products",
              "/analytics/top-products", vt, (403,))
    check_get("Vendor is blocked from marketplace inventory turnover",
              "/analytics/inventory-turnover", vt, (403,))
    check_get("Vendor is blocked from global customer analytics",
              "/customers/analytics", vt, (403,))
    check_get("Vendor is blocked from global customer segmentation",
              "/customers/segmentation", vt, (403,))
    check_get("Vendor is blocked from warehouse administration",
              "/warehouses/", vt, (403,))

    owned_products = []
    if vendor_products_response is not None and vendor_products_response.status_code == 200:
        try:
            owned_products = vendor_products_response.json()
        except ValueError:
            skip("Vendor product-specific checks", "Vendor product response was not JSON")

    if not owned_products:
        skip("Vendor own-product forecast/recommendations/CTR",
             "No vendor-owned products were returned")
    else:
        own_id = str(owned_products[0].get("_id") or owned_products[0].get("product_id") or "")
        if not own_id:
            skip("Vendor own-product forecast/recommendations/CTR",
                 "Could not read product ID from vendor product response")
        else:
            check_get("Vendor can forecast own product", f"/forecasting/{own_id}", vt)
            check_get("Vendor can request recommendations for own product",
                      f"/recommendations/{own_id}", vt)
            check_get("Vendor can read CTR for own product", f"/ctr/analytics/{own_id}", vt)

            own_vendor_ids = {
                str(p.get("vendor_id")) for p in owned_products if p.get("vendor_id") is not None
            }
            foreign = next((
                p for p in admin_products
                if str(p.get("vendor_id")) not in own_vendor_ids
                and str(p.get("_id") or "") != own_id
            ), None)
            if foreign:
                foreign_id = str(foreign.get("_id"))
                check_get("Vendor cannot forecast another vendor's product",
                          f"/forecasting/{foreign_id}", vt, (403,))
                check_get("Vendor cannot request another vendor's recommendations",
                          f"/recommendations/{foreign_id}", vt, (403,))
                check_get("Vendor cannot read another vendor's CTR",
                          f"/ctr/analytics/{foreign_id}", vt, (403,))
            else:
                skip("Cross-vendor product access checks",
                     "No other-vendor product ID was available in admin catalog")

    print("\n--- Summary ---")
    print(f"Passed: {passed} | Failed: {failed} | Skipped: {skipped}")
    if failed:
        print("Some checks need investigation. Share the failed endpoint/status lines.")
        return 1
    print("All executed checks passed. Review any skipped checks separately.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
