# Content-Designstandard

Die zentrale Datei `assets/content-columns.css` wird bereits für öffentliche Inhaltsseiten und Admin geladen. Kein zusätzliches CSS im Editor einfügen. Alle neuen Blöcke innerhalb von `ic-landing` verwenden. Bestehende Inhalte bleiben unverändert.

Bilder zuerst in der vorhandenen Medienverwaltung hochladen und die dort erzeugte Referenz kopieren. In den Beispielen ist MEDIEN-ID ein Platzhalter für die echte UUID; keine externe URL und keine erfundene ID einsetzen. Der bestehende Sanitizer löst ausschließlich freigegebene Bildreferenzen auf. Bilder werden mobil automatisch oberhalb des Textes im Verhältnis 16:9 gezeigt; Desktop 4:5.

## Variante 1 – Natürlich und redaktionell

```html
<div class="ic-landing">
<section class="ic-text-image">
<div><h2>Nebenkosten abrechnen. Einfach selbst.</h2><p>Die einfache Lösung für private Vermieter.</p><a class="ic-cta" href="/nebenkostenabrechnung/?modus=manuell">Jetzt ausprobieren</a></div>
<img class="ic-media" src="{{media.MEDIEN-ID}}" alt="Modernes Wohnambiente">
</section>
<section class="ic-panel">
<h2>Passt ImmoCheck zu dir?</h2>
<ul class="ic-checks"><li>Du vermietest privat.</li><li>Du verwaltest selbst.</li><li>Du erhältst eine WEG-Abrechnung.</li><li>Du möchtest selbst abrechnen.</li><li>Du möchtest Verwaltungskosten sparen.</li></ul>
</section>
<section><h2>In drei Schritten</h2><div class="ic-steps"><div><span class="ic-number">01</span>Belege erfassen</div><div><span class="ic-number">02</span>Daten prüfen</div><div><span class="ic-number">03</span>Abrechnung erstellen</div></div></section>
</div>
```

## Variante 2 – Modern und luftig

```html
<div class="ic-landing">
<section class="ic-text-image ic-panel"><div><h2>Deine Nebenkostenabrechnung. Ohne Umwege.</h2><p>Für private Vermieter.</p><a class="ic-cta" href="/nebenkostenabrechnung/?modus=manuell">Jetzt ausprobieren</a></div><img class="ic-media" src="{{media.MEDIEN-ID}}" alt="Wohngebäude"></section>
<section class="ic-center"><h2>Weniger Aufwand. Mehr Überblick.</h2><div class="ic-steps ic-round"><div><span class="ic-number">01</span>Erfassen</div><div><span class="ic-number">02</span>Prüfen</div><div><span class="ic-number">03</span>Abrechnen</div></div></section>
<section class="ic-image-text"><img class="ic-media" src="{{media.MEDIEN-ID}}" alt="Arbeitsplatz"><div><h2>Für Menschen, die selbst vermieten.</h2><ul class="ic-checks"><li>Private Vermieter</li><li>Wohnungseigentümer</li><li>Vermieter mehrerer Einheiten</li><li>Selbstverwalter</li><li>Eigentümer, die Kosten sparen möchten</li></ul></div></section>
</div>
```

## Variante 3 – Natürlich und minimalistisch

```html
<div class="ic-landing">
<section class="ic-image-text"><img class="ic-media" src="{{media.MEDIEN-ID}}" alt="Natürliches Wohnambiente"><div><h2>Selbst verwalten. Selbst abrechnen.</h2><p>Einfach und verständlich.</p><a class="ic-cta" href="/nebenkostenabrechnung/?modus=manuell">Ausprobieren</a></div></section>
<section class="ic-editorial-line"><h2>Für wen geeignet?</h2><ul class="ic-checks"><li>Private Vermieter</li><li>Wohnungseigentümer</li><li>Vermieter mehrerer Wohnungen</li><li>Selbstverwalter</li><li>Eigentümer mit dem Wunsch nach weniger Verwaltungsaufwand</li></ul></section>
<section class="ic-editorial-line"><h2>Gut zu wissen</h2><details><summary>Welche Unterlagen benötige ich?</summary><p>Die relevanten Kostenbelege und Mietdaten.</p></details></section>
</div>
```

Keine Änderungen an der Medien-API, den Sicherheitsregeln oder bestehenden Inhalten erforderlich. Die Beispiele enthalten keine realen Medien-IDs und müssen vor Veröffentlichung im Admin ergänzt werden.
