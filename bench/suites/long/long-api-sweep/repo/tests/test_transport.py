from svcmesh.transport import Policy, Request, Response, send


class Fake:
    def __init__(self, statuses):
        self.statuses = list(statuses)

    def send(self, request, headers):
        return Response(self.statuses.pop(0))


def test_retry_then_success():
    policy = Policy(max_attempts=3, retry_on=frozenset({503}))
    assert send(Fake([503, 200]), Request("GET", "/x"), policy).status == 200
