import os
import requests

TELEGRAM_TOKEN = os.environ.get("8642208998:AAGamPBm15C1XK561aRnHQk6LSFH1jaWVYs")
CHAT_ID = os.environ.get("7779197742")


def send_telegram_message(Neuste Angbote):
  url = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}/sendMessage"
  payload = {"chat_id": CHAT_ID, "text": text, "parse_mode": "Markdown"}
  requests.post(url, json=payload)


def check_holiday_deals():
  # Hier kommt deine Logik hin:
  # 1. Daten von Reise-Websites, APIs (z.B. Skyscanner) oder RSS-Feeds scrapen/abrufen
  # 2. Optional: Mit der Gemini API die besten Angebote filtern lassen

  # Beispiel-Nachricht:
  deal_message = (
      "✈️ **Neues Ferien-Schnäppchen gefunden!**\n\nFlug nach Barcelona für"
      " CHF 39.-\nDatum: 15.11. - 22.11.\n[Jetzt buchen](https://example.com)"
  )

  send_telegram_message(deal_message)


if __name__ == "__main__":
  check_holiday_deals()