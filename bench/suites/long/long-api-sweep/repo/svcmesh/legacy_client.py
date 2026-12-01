"""The old client, being retired: one `request` call, silent retries inside."""


class LegacyClient:
    """Retried silently up to 3 attempts in total on any 5xx status, without waiting, with a 30 s timeout."""

    def __init__(self, transport):
        self.transport = transport

    def request(self, method, path, body=None):
        for _ in range(3):
            response = self.transport.send_raw(method, path, body, 30)
            if response.status < 500:
                break
        return response
