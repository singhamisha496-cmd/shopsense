
from locust import HttpUser, task, between


class ShopSenseUser(HttpUser):

    wait_time = between(1, 2)

    @task
    def executive_dashboard(self):
        self.client.get("/executive")
