"""Os testes de plan/, multi/, hard/, behavior/, long/ e security/ são ocultos do agente e rodam só via check_oracles.py."""

collect_ignore_glob = [
    "plan/*",
    "multi/*",
    "hard/*",
    "behavior/*",
    "long/long-*/*",
    "security/*",
]
