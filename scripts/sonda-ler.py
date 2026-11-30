import json
try:
    lista = json.load(open("/tmp/c.json"))
except Exception:
    lista = []
for c in lista:
    print("  ", c.get("Names"), c.get("Image"), c.get("State"), c.get("Ports"))
