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

- **Heute** führt zur letzten Schreibstelle. Das Nachschlagen einer anderen Szene ändert die Schreibstelle nicht.
  Beim ersten Start ist das Beispielprojekt _Die Fundsache_ geöffnet.
  Über **Projekt → Bücherregal** kannst du ein eigenes Projekt anlegen und zwischen Projekten wechseln.
  Jeder Arbeitsbereich merkt sich seine Ansicht. Die Schaltfläche oben links nennt das Rücksprungziel.
  In der installierten Web-App kannst du dafür auch vom linken Bildschirmrand nach rechts wischen.
- Unter **Geschichte** bearbeitest du die Prämisse, den Plot und die Szenen.
  Mit **Szenen durchsuchen** findest du Wörter und Sätze im Titel oder Manuskript. Tippe auf einen Treffer, um die Fundstelle zu öffnen.
  Im **Szenenplan** legst du die Reihenfolge, den Arbeitsstand und die beteiligten Figuren fest.
  Über **Szene löschen** entfernst du eine Szene samt Text, Notizen und früheren Fassungen.
- Im Bereich **Text** schreibst du an der Szene. **Kontext** zeigt Figuren, Bezüge und den nächsten Schritt über dem Manuskript.
  Unter **Aa** stellst du Schriftgröße und Zeilenabstand für das Manuskript ein. Die Auswahl gilt auf diesem Gerät auch für andere Projekte.
  Mit **Fertig** verlässt du den Schreibmodus.
  Unter **Überarbeiten** kannst du eine Textfassung sichern, mit dem Manuskript vergleichen oder wiederherstellen.
  Beim Wiederherstellen wird vorher auch die aktuelle Fassung gesichert.
- Unter **Material** sammelst du Figuren und Ideen. Figurenprofile führen zu den Szenen, in denen die Figur auftritt.
  Über **Figur löschen** auf der geöffneten Figurenkarte entfernst du eine Figur samt ihren Szenenzuordnungen aus dem Projekt.
- Unter **Plan → Bezüge** kannst du Szenen miteinander verknüpfen. Der Bezug erscheint bei beiden Szenen.
  Szenen und Figuren haben eigene Adressen. Ein Link funktioniert dort, wo das dazugehörige Projekt lokal gespeichert ist.
- Über **Projekt → Export und Sicherung** lädst du Projekt, Szene oder Manuskript als Markdown herunter.
  Eine **Projektsicherung** enthält das ganze Projekt einschließlich der früheren Textfassungen.
  Im Projektmenü siehst du, wann du auf diesem Gerät zuletzt den Download einer Projektsicherung gestartet hast.
  Der Import einer JSON-Sicherung legt eine eigene Kopie im Bücherregal an.

Die Werkstatt speichert automatisch in IndexedDB.
Browserprofil und Website-Adresse bestimmen, welche Projekte geöffnet werden.
Für einen Wechsel von Gerät, Profil oder Adresse exportiere deine Projekte als JSON und importiere sie am neuen Ort.
Bewahre die Sicherungen außerhalb des Repositorys auf.
Wenn du die Website-Daten löschst, entfernst du auch die dort gespeicherten Projekte.

Sobald im Projektmenü **Offline bereit** erscheint, kannst du die Werkstatt unter derselben Adresse ohne Verbindung öffnen und weiterarbeiten.
