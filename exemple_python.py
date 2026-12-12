# pip install requests
import os, time, requests

URL = os.environ["MARPATI_URL"].rstrip("/")  # ex : https://mon-service.onrender.com
HEADERS = {"Authorization": "Bearer " + os.environ["MARPATI_SESSION_ID"]}


def envoyer(numero, texte):
    r = requests.post(f"{URL}/v1/send", json={"to": numero, "text": texte}, headers=HEADERS, timeout=60)
    r.raise_for_status()


def recevoir():
    r = requests.get(f"{URL}/v1/messages", headers=HEADERS, timeout=60)
    r.raise_for_status()
    return r.json()["messages"]


if __name__ == "__main__":
    while True:
        try:
            for m in recevoir():
                print(m["name"], ":", m["text"])
                if m["text"].lower() == "ping":
                    envoyer(m["from"], "pong")
        except requests.RequestException as e:
            print("Erreur :", e)
        time.sleep(3)
