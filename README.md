# Silvester 2026 – unsere Planungs-App

Eine kleine Web-App für einen ruhigen Silvesterabend mit Freunden. Alle Gäste können:

- **Start:** die Begrüßung, das Grundprinzip („Alles kann, nichts muss“) und einen Countdown sehen
- **Ablauf:** den groben Fahrplan des Abends sehen und ändern
- **Programm:** Aktivitäten, Drinks und Essen vorschlagen, abstimmen („Gern / Egal / Lieber nicht“) und Punkte übernehmen („Ich übernehme das“)
- **Einkauf:** sehen, was besorgt werden muss, wer was kauft oder mitbringt, und Sachen abhaken
- **Leute:** auf einen Blick sehen, wer was organisiert und wer was besorgt

Alles ist miteinander verknüpft: Eine Sache auf der Einkaufsliste (z. B. „Zinn zum Gießen“) gehört zu einem oder mehreren Programmpunkten (z. B. „Zinngießen“). Paula kann das Zinngießen organisieren, du kaufst das Zinn, und sie bringt die Schüssel mit. Jeder sieht das am Programmpunkt, in der Einkaufsliste und bei der Person.

Die App ist mit Beispielinhalten gefüllt (Raclette, Quizshow, Drinks mit Rezepten, Einkaufsliste). Alles davon lässt sich in der App ändern oder löschen.

---

## 1. Auf GitHub hochladen

1. Auf [github.com](https://github.com) ein neues Repository anlegen, z. B. `silvester`. Es darf öffentlich sein.
2. Im Repository auf **Add file → Upload files** gehen und **alle Dateien aus diesem Ordner** hineinziehen (auch die unsichtbare `.nojekyll`, falls dein System sie anzeigt – sie ist optional).
3. **Commit changes** klicken.
4. Unter **Settings → Pages** bei „Build and deployment“ **Deploy from a branch** wählen, Branch **main** und Ordner **/ (root)**, dann **Save**.
5. Nach ein, zwei Minuten läuft die App unter `https://DEIN-NAME.github.io/silvester/`.

Ohne Schritt 2 läuft die App jetzt schon – aber im **Demo-Modus**: Jede Person sieht nur ihre eigenen Änderungen.

## 2. Gemeinsames Planen einschalten (Supabase, kostenlos)

Damit alle dieselben Daten sehen und Änderungen live ankommen, braucht die App eine kleine Datenbank.

1. Auf [supabase.com](https://supabase.com) kostenlos anmelden und ein **neues Projekt** anlegen (Region z. B. Frankfurt).
2. Im Projekt links **SQL Editor** öffnen, **New query**, den kompletten Inhalt von `supabase.sql` einfügen und **Run** klicken.
3. Unter **Project Settings → API** (bzw. **API Keys**) zwei Werte kopieren:
   - die **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - den **anon public** bzw. **publishable** Key
   - ⚠️ **Nicht** den `service_role` / `secret` Key – der gehört nie auf eine Webseite.
4. In `config.js` die beiden Werte eintragen und die Datei auf GitHub aktualisieren (Datei öffnen → Stift-Symbol → einfügen → **Commit changes**).

Fertig. Unten auf jeder Seite steht jetzt der Hinweis „Live: Änderungen sehen alle sofort“.

## 3. Mit den Gästen teilen

Einfach den GitHub-Pages-Link schicken (auf der Startseite gibt es auch den Knopf „Link teilen“). Beim ersten Öffnen fragt die App „Wer bist du?“ – danach weiß sie auf diesem Gerät, wer da ist.

## Gut zu wissen

- **Keine Logins:** Jeder mit dem Link kann alles sehen und bearbeiten. Das ist für eine Party unter Freunden gedacht – trag also keine privaten Daten wie Adressen oder Telefonnummern ein.
- **Gelöschtes** wird nur ausgeblendet, nicht endgültig entfernt.
- **Nächstes Jahr:** in `config.js` einfach `partyId` ändern (z. B. `silvester-2027`) – dann startet die App frisch mit den Beispielinhalten, die alten Daten bleiben erhalten.
- **Supabase-Gratisprojekte** werden nach einer Woche ohne Nutzung pausiert. Falls die App „Daten konnten nicht geladen werden“ meldet, im Supabase-Dashboard das Projekt einfach wieder starten.
- **Texte der Startseite** (Titel, Begrüßung, Grundprinzip, Countdown) lassen sich direkt in der App über das Stift-Symbol beim Grundprinzip ändern.

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Grundgerüst der Seite |
| `styles.css` | Aussehen (Nachtblau und Gold) |
| `app.js` | Die ganze Logik und die Beispielinhalte |
| `config.js` | Deine Supabase-Daten und der Party-Name |
| `supabase.sql` | Einmal in Supabase ausführen |
