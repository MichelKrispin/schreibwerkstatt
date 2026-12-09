# Schreibwerkstatt

Eine deutschsprachige Browser-App zum Planen, Schreiben und Überarbeiten von Geschichten.
Ein statischer Webserver genügt.

## Lokal starten

Starte im Projektordner einen lokalen Webserver, zum Beispiel mit Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Öffne anschließend `http://localhost:8000/` in einem aktuellen Browser, der Website-Daten zulässt.
Wenn du später zur Werkstatt zurückkehrst, verwende dieselbe Adresse und dasselbe Browserprofil.

## Arbeiten und sichern

- **Heute** führt zur zuletzt geöffneten Szene.
  Beim ersten Start ist das Beispielprojekt _Die Fundsache_ geöffnet.
  Im **Bücherregal** kannst du ein eigenes Projekt anlegen und zwischen Projekten wechseln.
  Über **Zurück** kommst du zur vorherigen Ansicht. In der installierten Web-App kannst du dafür auch vom linken Bildschirmrand nach rechts wischen.
- Unter **Geschichte** bearbeitest du die Prämisse, den Plot und die Szenen.
  Im **Szenenplan** legst du die Reihenfolge, den Arbeitsstand und die beteiligten Figuren fest.
  Über **Szene löschen** entfernst du eine Szene samt Text, Notizen und früheren Fassungen.
- Im Bereich **Text** schreibst du an der Szene.
  Unter **Überarbeiten** kannst du eine Textfassung sichern oder wiederherstellen.
  Beim Wiederherstellen wird vorher auch die aktuelle Fassung gesichert.
- Unter **Material** sammelst du Figuren und Ideen.
  Über **Figur löschen** auf der geöffneten Figurenkarte entfernst du eine Figur samt ihren Szenenzuordnungen aus dem Projekt.
- Unter **Export** lädst du Projekt, Szene oder Manuskript als Markdown herunter.
  Eine **Projektsicherung** enthält das ganze Projekt einschließlich der früheren Textfassungen.
  Der Import einer JSON-Sicherung legt eine eigene Kopie im Bücherregal an.

Die Werkstatt speichert automatisch in IndexedDB.
Browserprofil und Website-Adresse bestimmen, welche Projekte geöffnet werden.
Für einen Wechsel von Gerät, Profil oder Adresse exportiere deine Projekte als JSON und importiere sie am neuen Ort.
Bewahre die Sicherungen außerhalb des Repositorys auf.
Wenn du die Website-Daten löschst, entfernst du auch die dort gespeicherten Projekte.

Sobald im Fußbereich **Offline bereit** erscheint, kannst du die Werkstatt unter derselben Adresse ohne Verbindung öffnen und weiterarbeiten.
