
# Reflexion der AI-Nutzung – Smart Task Manager

## 1. Verwendete AI-Tools

- **ChatGPT (Codex):** Requirements, Projektbeschreibung, Dokumentation, Entwicklung der Wochenansicht und Testanalyse.
- - Hat besonders gut Text generiert. Dadurch wurden die Requirements gut lesbar und gut erreichbar
- **Claude Code (Opus 5.5) + Claude Sonnet 5.5:** MVP-Implementierung, TDD, Code-Reviews und Refactoring 
- - Mit Claude und TDD konnte das Projekt besonders gut verwirklicht und nebenbei überprüft werden.
- **Gemini Flash 3.8:** Unterstützung bei der Architekturplanung in Phase 2.



## 2. Intensität der AI-Nutzung und Eigenleistung

- Während der Planung, der Projektdefinition und der Architektur musste die KI besonders unterstützt werden. Die KI wurde hier nur benutzt um den Fließtext zu schreiben oder Tipps für unbekannte Technologien zu geben
- Der Code wurde mittels TDD mit der KI unterstützt entwickelt. Hier wurde der Code nichtmehr selbst geschrieben, sondern nur mehr refactored.

## 3. Wesentliche AI-Interaktionen

ChatGPT half uns bei der Anforderungsanalyse, unsere Ideen zu strukturieren und den Umfang des MVPs festzulegen. Durch eigene Entscheidungen und mehrere Überarbeitungen konnten wir die Anforderungen konkretisieren und priorisieren. Die Haupt-Contribution der KI war dadurch nur das schreiben von preapproved Text.

Claude Code unterstützte uns bei der Implementierung und setzte den Priorisierungsalgorithmus mittels TDD um. Bei der Planung zeigte sich jedoch, dass eine erste Fehlerbehebung bei gleichzeitigen Änderungen unvollständig war. Weitere Reviews und Regressionstests halfen, das Problem zu lösen.

Auch die Wochenansicht entstand gemeinsam mit ChatGPT. Durch Rückfragen und eigene Entscheidungen zur Darstellung und Aufgabenverteilung konnten wir unsere Vorstellungen konkretisieren und einen funktionierenden Wochenkalender umsetzen.



## 4. Erfolgreiche und problematische AI-Ergebnisse

| Erfolgreich | Problematisch |
| --- | --- |
| Schnelle Umsetzung klarer Anforderungen | Unvollständige Fehlerbehebungen, einige Punkte nicht bedacht, Unsinnige Trennungen, die per Hand aufgedröselt werden mussten|
| Erstellung umfangreicher Tests | Übersehene Sonderfälle, Verschachtelte Test-files |
| Schnelle Dokumentation |  |
| Unterstützung bei Refactoring | Großer Kontrollaufwand, zusätzlich lange KI ausgaben als Bloat |

## 5. Auswirkungen auf Entwicklungszeit und Qualität

- Zeitgewinn: Implementierung, Tests und Dokumentation. (Auch Grundwissen in neuer Technologie erlernen)
- Zusätzlicher Aufwand: Rückfragen/Korrekturen, Reviews und Architektur/Planung.

- Qualitätsmetriken konnten ohne langes Probieren schnell eingefügt werden des geprüften Projektstands:
  - 294 von 294 automatisierten Tests bestanden.
  - 95,14 % Statement Coverage.
  - 92,88 % Branch Coverage.
  - 95,45 % Function Coverage.
  - 95,59 % Line Coverage.
  - Typecheck, Lint, Format Check und Build erfolgreich.


## 6. Risiken und Grenzen

- Fallacy zur schnellen Zustimmung/ unvollständiger Korrektur wenn Müde..
- Übersehene Sonderfälle und unvollständige Tests.
- Abhängigkeit von der Qualität der Prompts und des gewählten Modells.
- Gefahr, generierten Code ohne ausreichendes Verständnis über die gewählte Technologie zu übernehmen.

## 7. Lessons Learned

- Erhöhter Aufwand besteht in der Planung und der Ausreifung der Grundidee. Requirements, Userstories, etc sind von der KI generiert oft obsolet.
- Die KI baut schnell ein eigenes Programm. Vage Definitionen sollten am besten in einem separaten "HilfsChat" bearbeitet werden. Sonst wird eigenes Ergebnis schnell getrübt/vegiftet
- TDD funktioniert super mit KI. dadurch fällt auch einiges an Refactoring am Code weg. Das Refactoring für Tests ist hier dann einfacher.
- Erstes großes Arbeiten mit KI-Agenten und kennenlernen der Technologie.
  
