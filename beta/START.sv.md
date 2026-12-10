# Kom igång: dela en fil med någon

Den här sidan är för dig som fått en mapp av någon och vill prova. Du behöver ingen förkunskap
och du skriver inga kommandon. Det tar ungefär tio minuter.

**Vad som händer:** du och en annan person startar var sin *agent* på era datorer. Den ena delar
en fil, den andra hämtar den. Filen går krypterad hela vägen, och den hamnar i en *sluss* hos
mottagaren: inget släpps in på datorn förrän mottagaren trycker på knappen.

## Du behöver

- En **Mac** med **Python 3.6 eller senare**. Har du inte Python märker du det i steg 3 nedan;
  installera det då från python.org och börja om.
- **`DAP-Share.zip`** från betans sida, https://dapshare.app/beta/, med lösenordet du fått.
  Steg 1 nedan.
- **En kod** som ni kommer överens om, minst sex tecken. Till exempel `tisdag-2026`.

## Starta

1. **Ladda ner och packa upp.** På https://dapshare.app/beta/, skriv lösenordet du fått och tryck **Ladda ner för Mac**. Om
   webbläsaren frågar var filen ska sparas, välj en plats du hittar igen, till exempel
   Skrivbordet, och tryck **Spara**. Dubbelklicka på `DAP-Share.zip` där. Bredvid den får du
   `DAP-Share`, den gröna ikonen med ögonen.

2. **Flytta appen till Program.** Dra `DAP-Share` till *Program* (*Applications*) i Finders
   vänsterspalt. Om du hade DAP-Share sedan tidigare frågar Mac:en om den äldre ska ersättas:
   tryck **Ersätt**.

3. **Öppna den inifrån.** Mac:en öppnar inte en nedladdad app med ett dubbelklick när
   utvecklaren inte är registrerad hos Apple. Det säger inget om vad appen gör. Starta den så
   här i stället; du behöver inte skriva något:

   1. I *Program*, **högerklicka** på `DAP-Share` och välj **Visa paketinnehåll**. Ett fönster
      öppnas med en mapp, `Contents`.
   2. Öppna `Contents`, och sedan mappen `MacOS` i den. Där ligger en fil, `DAP-Share`.
   3. **Högerklicka** på den filen, välj **Öppna med** och sedan **Terminal**. Om Terminal inte
      finns i listan, välj *Annat…*, öppna mappen *Verktygsprogram* och välj *Terminal* där.
   4. Mac:en säger att "DAP-Share" är ett Unix-program som laddats ner från internet och frågar
      om du är säker på att du vill öppna det. Tryck **Öppna**. Ett Terminalfönster visar några
      rader; det kan stängas.

   Öppna appen på samma sätt när du har laddat ner en ny version.

   *Andra sätt, om du hellre vill.* På en del Mac räcker det att högerklicka på appen, välja
   **Öppna**, och **Öppna** en gång till i rutan. På macOS 15 eller senare: dubbelklicka på
   appen, stäng rutan, sedan *Systeminställningar* → *Integritet och säkerhet* → **Öppna ändå**.
   Den som hellre skriver kan öppna *Terminal* och köra
   `xattr -dr com.apple.quarantine /Applications/DAP-Share.app`, som tar bort Mac:ens märke på den
   här nedladdade appen; sedan räcker ett dubbelklick.

4. **Skriv ditt namn** i rutan som frågar efter det, och tryck OK. Den du delar med ser namnet.
   Rutan kommer bara allra första gången.

5. **Webbläsaren öppnar skärmen**, och Finder öppnar din delningsmapp. Överst på skärmen står ditt
   namn och *Din adress*, en rad som börjar med `dap:crypto:`. Till höger ska det stå
   **online** (eller *ansluter …* en kort stund).

Appen har inget eget fönster: skärmen i webbläsaren är dess fönster. Öppnar du appen igen öppnas
skärmen igen. För att stänga av den: **Inställningar**, kortet *Den här datorn*, **Stäng av DAP-Share**.

Dina filer ligger i mappen **`DAP-Share`** i din hemmapp, med mörk ikon och grön flik, inte inne i
appen. Drar du den mappen till Finders vänsterspalt ligger den alltid ett klick bort.

Skärmen följer webbläsarens språk, svenska eller engelska. Länken uppe till höger byter. Är
datorn inställd på engelska heter mapparna `Share` och `Received` i stället för `Dela` och
`Mottaget`.

## Om du ska DELA en fil

1. Lägg filen i mappen **`DAP-Share/Dela`** i din hemmapp. Finder öppnade den åt dig första
   gången, och knappen **Öppna mappen** på skärmen öppnar den när som helst.

2. På skärmen, i rutan **Dela**: filen dyker upp inom några sekunder. Bocka för den.

3. Under *Vem får dem* väljer du **den som har en kod**, och skriver koden ni kommit överens om i
   fältet under.

4. Tryck **Dela de förbockade**. Filen står nu under *Delas just nu*.

5. Tryck **Kopiera** bredvid din adress överst på skärmen, och skicka adressen till den andra
   personen.

## Om du ska HÄMTA en fil

1. På skärmen, i rutan **Möt någon**, under *Över internet*: klistra in den andras adress i
   fältet `dap:crypto:…`. Fältet för relä bredvid är redan ifyllt.

2. Skriv koden i fältet *kod*.

3. Tryck **Möt**. Under *Möten* står nu filen, med en färg. Grönt betyder att kontrollerna gick
   igenom.

4. Tryck **Släpp in de gröna**. Det är knappen: först nu hamnar filen på din dator, i mappen
   **`DAP-Share/Mottaget`** i din hemmapp.

   Det som är rött släpps inte in med den knappen.

## Hitta folk och bli vänner

1. Första gången frågar skärmen **Ska andra kunna hitta dig?** Svara **Ja, gör mig synlig**, så
   kan den som har appen hitta ditt namn. Bara vänner du accepterar ser någonsin dina filer.

2. Tryck **Vänner** på första skärmen. Under **Hitta folk**: skriv ett namn och tryck **Sök**.

3. Tryck **Bli vänner** vid personen. De ser din förfrågan överst på sin skärm och trycker
   **Acceptera**. Ni är vänner när båda har sagt ja; du behöver inte göra något mer. Är de borta
   skickas förfrågan när de är tillbaka.

4. För att stoppa någon: tryck **Blockera** vid deras namn eller förfrågan. De får inget från dig
   och deras förfrågningar visas inte; de får inte veta det. **Häv blockering** finns under dina
   vänner. Vad katalogen visar och sparar: https://dapshare.app/beta/privacy.html

## Med vänner: ingen kod, ingen knapp

När du och en annan person är vänner i appen behöver ingen av er dela fil för fil.

1. Första gången frågar skärmen **Ska dina vänner se din delningsmapp?** Svara
   **Ja, visa den för mina vänner**. Från och med då kan dina vänner hämta det som ligger i din
   delningsmapp i `DAP-Share`. Lägg en fil där så kan de hämta den; ta bort den så är den borta.
   Ingen som inte är din vän ser mappen. Du ändrar svaret under **Vänner**, vid
   **Vänner ser din delningsmapp**.

2. Titta i en väns mapp: tryck **Vänner** på första skärmen, hitta vännen, tryck **Visa mappen**.
   Du ser filnamnen. Inget har hämtats än.

3. Tryck **Hämta** på dem du vill ha, eller **Hämta alla**. De hamnar i `DAP-Share/Mottaget`.
   Under *Utvalt åt dig* ligger filer som din vän, eller din väns AI-agent, valt åt dig.

## Din telefon, var du än är

Din egen telefon kan visa samma skärm som datorn, var du än är: över internet, krypterat hela
vägen. Telefonen får göra det du gör på skärmen, utom att ändra inställningarna. Högst tre
telefoner.

Datorn måste vara på och vaken, med DAP-Share igång. En telefon kan inte väcka en dator som
sover; se *Så att telefonen hittar datorn vaken* nedan.

**Anslut en telefon**

Hade du kopplat telefonen till den förra appen: tryck **Ta bort** vid den under **Din telefon,
var du än är** i datorns inställningar, och koppla igen från `https://dapshare.app/beta/remote`.

1. **På datorn:** tryck **Inställningar** på skärmen. Under **Din telefon, var du än är**: tryck
   **Anslut en telefon**. En fyrkantig kod visas. Den gäller en gång, i fem minuter.

2. **På telefonen:** öppna `https://dapshare.app/beta/remote` i Safari. Tryck på Dela-knappen
   (fyrkanten med pilen) och välj **Lägg till på hemskärmen**. En DAP-Share Beta-ikon hamnar på
   hemskärmen. (På Android: webbläsarens meny, sedan *Lägg till på startskärmen*.)

3. **Öppna den ikonen**, inte sidan i Safari: ikonen har sitt eget minne, och det är där
   telefonen kommer ihåg din dator. Tryck **Skanna koden på min dator** och rikta kameran mot
   koden på datorns skärm. Frågar telefonen om sidan får använda kameran: tillåt det.

4. **Jämför de fyra siffrorna.** Telefonen visar fyra siffror. Datorns skärm frågar nu
   *En telefon vill bli din fjärrkontroll* och visar också fyra siffror. Är de samma: tryck
   **Ja, tillåt** på datorn. Är de olika, eller frågar datorn utan att du själv just har skannat
   koden: tryck **Nej**.

5. Telefonen visar nu din skärm. Från och med nu räcker det att öppna ikonen.

**Filer mellan telefonen och datorn:** tryck **Filer på datorn** på telefonens första skärm.
**Spara till telefonen** hämtar en fil från datorn. **Välj filer** skickar en från telefonen; den
hamnar i din delningsmapp på datorn. Högst 200 MB per fil.

**Ta bort en telefon:** tryck **Inställningar** på datorn. Under **Din telefon, var du än är**:
tryck **Ta bort** vid telefonen, och sedan **Ja, ta bort**. Den är ute direkt, och kommer inte in
igen förrän du ansluter den på nytt. Gör så om en telefon kommer bort. *Glöm den här datorn* på
telefonen får bara telefonen att glömma: datorn har kvar telefonen i sin lista tills du tar bort
den där.

**Så att telefonen hittar datorn vaken:** tryck **Inställningar** på datorn. Under
**Den här datorn** finns två reglage:

1. **Håll den här Macen vaken medan DAP-Share är igång**: tryck **Slå på**. Då somnar Macen inte
   av sig själv. En bärbar Mac sover ändå när locket är stängt, så låt den sitta i laddaren med
   locket öppet. Skärmen får slockna; det gör ingenting.

2. **Starta DAP-Share när jag loggar in**: tryck **Slå på**. Från nästa gång du loggar in på
   Macen startar DAP-Share av sig själv, tyst, utan att öppna skärmen. Flyttar du appen till en
   annan mapp: stäng av och slå på igen. Det fungerar också för en app du öppnade inifrån
   (steg 3): DAP-Share startar då sin egen startfil vid inloggningen, på samma sätt som du
   öppnade den, så att Macen inte stoppar den. Inte provat på en riktig Mac än: startar den
   inte, säg till.

## Bara en telefon, och en återställningskod

Har du ingen dator kan DAP-Share köras helt i telefonen (när molnet finns att få: det kräver en
inbjudan av en vän som redan har det).

1. **På telefonen:** öppna `https://dapshare.app/beta/remote`, lägg sidan på hemskärmen och öppna den
   därifrån. Tryck **Jag har bara en telefon**, läs texten och tryck **Gör min DAP-Share här**.
   Du ser din adress.
2. **Gör en återställningskod nu?** Tryck **Ja**. Du ser en kod i åtta grupper och en fyrkantig kod.
   Skriv ut den eller skriv av den, och lägg den där ingen annan ser den: den som har koden kan bli
   du. Skriv sedan de två grupper som sidan ber om och tryck **Klar**. Koden visas inte igen. En ny
   kod gör du under **Inställningar**, **Gör en ny kod**; den gamla slutar då gälla.
3. **Om telefonen kommer bort:** öppna `https://dapshare.app/beta/remote` på en ny telefon (från
   hemskärmen), tryck **Har du en kod?**, skriv eller skanna koden och tryck **Fortsätt**. Det står
   *Välkommen tillbaka*, med samma adress, samma filer och samma vänner. Gör en ny kod direkt.
   Har någon din gamla telefon upplåst kan de göra allt du kan; då är det enda säkra att börja om
   med en ny adress.
4. **Om du skaffar en dator:** starta DAP-Share på datorn för första gången. Hemskärmen frågar
   **Har du DAP-Share i en telefon?** Skriv koden och tryck **Ta över med koden**. DAP-Share startar
   om med din adress och dina vänner, och filerna i molnet hamnar i datorns mappar. Tryck sedan på
   telefonen **Inställningar**, **Koppla till en dator**, och anslut telefonen som under *Din
   telefon, var du än är* ovan; svara **Ja** på frågan om den ska fungera även när datorn är av.
   Molnsidan på datorn säger **Klart** när telefonen är datorns enhet.
5. **Att träffas med bara en telefon:** tryck **Vänner**, **Lägg till vän**. Så länge den sidan är
   framme syns telefonen för den du träffar: det står *Synlig för den du träffar till* och en tid.
   Den andra skannar din kod (**Visa min kod**), eller så skannar du deras (**Skanna deras kod**).
   Telefonen slutar synas tio minuter efter att du tryckte senast, och genast om du lämnar sidan
   eller lägger telefonen ifrån dig; då står det **Synlig igen?**, och ett tryck gör den synlig igen.
   Samma sak gäller när du delar med en kod: den andra kan hämta bara medan koden är framme på din
   telefon. Dina vänner hämtar det du delar med dem även när telefonen är av, från molnet.

## Om datorn försvinner

En telefon som fungerar även när datorn är av kan ta över om datorn blir borta för gott (stulen,
trasig, utan säkerhetskopia). Den första sådana telefonen får det av sig själv.

1. **På datorn:** tryck **Inställningar**. Under **Din telefon, var du än är** står det
   *Får ta över om datorn försvinner* vid den telefonen. Vill du att en annan ska få det: tryck
   **Får ta över om datorn försvinner** vid den. Vill du att ingen ska få det: tryck **Ingen ska ta
   över**.
2. **Om datorn är borta:** öppna DAP-Share Beta-ikonen på den telefonen. Tidigast fyra månader efter att
   datorn senast var på står det *Datorn har inte hörts av sedan …* och en fråga. Tryck **Ja,
   fortsätt härifrån**. Telefonen blir din DAP-Share med en ny adress; det som fanns i molnet följer
   med. Gör en återställningskod direkt, som under *Bara en telefon* ovan.
3. **Dina vänner** får var och en frågan på sin egen skärm, *… dator är borta. … fortsätter från sin
   telefon med en ny adress. Godta?*, och svarar **Godta** eller **Nej**. Ingen blir din vän på den
   nya adressen utan att själv säga ja.
4. **Kommer datorn tillbaka** efter det: vännerna som sa ja ser *… gamla adress hörs av igen*, och
   kan trycka **Lägg till igen**.

## Vänförfrågningar när allt är av

När molnet är på kan den som vill bli din vän lämna en förfrågan i molnet medan datorn och
telefonen är av. Den väntar där i upp till 30 dagar och syns på alla dina enheter så fort någon av
dem är på, under **Vänförfrågningar**. Svarar du på en enhet syns svaret på alla. Ja på en telefon
medan datorn är av blir en vän när datorn är på igen (*Görs när datorn är på*); med bara en
telefon blir det en vän direkt. Nej och **Blockera** gäller direkt överallt, och den som frågade
får aldrig veta det.

För att försegla förfrågan får den som frågar se ditt kort (dina enheters nycklar och när det
senast förnyades). Vill du inte det: **Inställningar**, **Molnet**, **Vänförfrågningar när allt är
av**, tryck **Stäng av** (med bara en telefon: under **Inställningar**). Då når en förfrågan dig
bara när datorn eller telefonen är på, som förut.

## Ett projekt med en vän

Ett projekt är en delad mapp för dig och en vän, med ett uppdrag ni båda godkänt, en deadline och en
rapporttid. Era AI:er (din och vännens) kan sedan arbeta i den, och bara i den, tills deadline. Det
här finns i betan (v0.11.0-beta.1) och senare. Båda behöver den versionen, och ni behöver vara
vänner i appen. Ett projekt kräver att båda har DAP-Share på en dator; med bara en telefon går det
inte än.

**Först: hur mycket du litar på vännen (nivån)**

1. Tryck **Vänner** och sedan på vännens namn. Du ser tre knappar:
   **Nivå 1 · Allt väntar på ditt ja**, **Nivå 2 · Gröna går rakt in** (en ny vän börjar här) och
   **Nivå 3 · Allt går rakt in**. Under den som är vald står vad den betyder.

2. Vill du att era AI:er ska kunna arbeta utan avbrott, och litar du helt på vännen: tryck **Nivå 3 · Allt går rakt in**. Skärmen
   frågar i rött: *Nivå 3 för Anna? Allt Anna skickar går rakt in, även program i era projekt. Du
   blir inte tillfrågad igen förrän du sänker nivån.* Tryck **Ja, nivå 3**. Det går bara på datorns
   egen skärm, inte från telefonen.

3. Nivå 3 är ditt ja i förväg. Granskningen tittar ändå på allt och visar färgen, men stoppar
   inget. **Inget som kommer in startas någonsin av DAP-Share**: ett program hamnar som en vanlig fil,
   utan att gå att köra, och Mac:en frågar innan det startar som en app eller ett skript om du själv
   dubbelklickar på det (den frågar inte innan ett dokument öppnas: för ett dokument med makron
   bestämmer Offices egen makroinställning). Program utanför ett projekt väntar ändå på ditt tryck,
   och så gör en fil som kommer från vännens telefon i stället för datorn. På nivå 2 går gröna
   ändringar i projektet rakt in, och program och allt som inte är grönt väntar på ditt tryck; på
   nivå 1 väntar allt.

4. Sänka går alltid, från datorn eller telefonen: tryck **Nivå 1** eller **Nivå 2**. Det gäller direkt.

**Starta ett projekt**

1. På vännens sida: tryck **Nytt projekt med Anna**. Fyll i **Namn**, **Beskrivning** och **Idé
   (BRIEF)** (vad agenterna ska göra), **Slutdatum** (högst 30 dagar fram) och **Rapport** (hur
   ofta era AI:er skriver en kort rapport: **Varje timme**, **Var 3:e timme** … **Var 24:e timme**,
   eller **Kontinuerligt, tills agenterna är nöjda**). Bocka för filer under **Lägg till filer** om
   du vill. Raden under säger ungefär hur många gånger din AI väcks.

2. Tryck **Skicka till Anna**. Projektet visar *Skickat till Anna · väntar*.

3. **Hos Anna** visas en knapp på första skärmen, och under Väntar: **Nytt projekt från Don**. Hon
   ser idén och filerna, och tre knappar:
   - **Lägg till**: hon skriver till idéer, ändrar uppdraget eller lägger till filer, och skickar
     tillbaka. Då är det din tur, och skärmen visar vad hon lade till.
   - **Starta samarbetet**: först står tre korta rader under **Det här får agenterna** (uppdraget,
     vems filer, nivån). Projektet startar på exakt den version den andra skickade.
   - **Nej tack**: projektet slutar, för er båda.

4. Det kan gå fram och tillbaka hur många gånger som helst. När en av er trycker **Starta
   samarbetet** står det *Startat · väntar på att Anna ser det* tills den andras dator har sett
   starten; sedan *Pågår · slut {datum}*. Först då kan era AI:er arbeta.

5. Projektet finns under **Dela**, raden **Projekt**, och på vännens sida. Mappen ligger i
   `~/DAP-Share/Projekt/` på er båda datorer. Lägger du filer i dess mapp `files/` i Finder frågar
   skärmen *2 nya filer i {projekt}: dela med Anna?*: tryck **Ja**.

**Medan det pågår**

- **Pausa** stoppar båda AI:erna direkt (*Pausat av dig* hos dig, *Pausat av Don* hos vännen);
  **Fortsätt** startar igen. **Stoppa** frågar *Stoppa projektet? Agenterna når det inte mer.
  Mappen blir kvar hos er båda.* och slutar för gott när du trycker **Ja, stoppa**. Allt det går
  från telefonen också. Är datorn av gäller **Pausa** och **Stoppa** från telefonen direkt, också för
  vännens AI; **Fortsätt** och **Ändra deadline** väntar på datorn (*Görs när datorn är på*).
- **Deadline:** vid slutdatumet slutar AI:ernas tillgång av sig själv. Vill du fortsätta innan
  dess: **Mer** → **Ändra deadline**. Har slutdatumet redan passerat står **Ändra deadline** direkt
  på projektets sida. Har vännen inte ändrat sin säger skärmen *Anna har inte ändrat deadline. Din
  AI arbetar ensam på ditt abonnemang.* med **Ändra ändå**. Hos vännen står då *Don ändrade
  deadline till {datum}. Du också?* med **Ja** och **Nej**.
- **Kontinuerligt:** skärmen säger *Kontinuerligt: din AI väcks varje timme och skriver en rapport
  var 6:e timme.* Det pågår tills båda AI:erna sagt att de är nöjda (*Agenterna är klara.*). Ett
  slutdatum gäller ändå.
- **Rapporterna** står under **Mer**, **Rapporter**: varje rapport med vad DAP-Share själv räknade
  (*DAP-Share räknade: …*), och vännens som *Anna skriver att: …*. Kommer en rapport inte står
  *Din rapport är sen (väntad {tid})* eller *Annas rapport är sen*.
- **Två versioner:** skriver båda samma fil samtidigt behålls båda (*2 versioner*). Tryck **Behåll
  den här** vid den du vill ha.

**Vad AI:n ser:** bara det här projektets uppdrag, anteckningar, rapporter och filer, märkta med vem
som skrev dem, och vännens namn. Aldrig ditt bibliotek, din sluss, Mottaget, andra vänner eller
andra projekt. Det din AI läser går till ditt AI-företag (Anthropic, OpenAI …), på deras villkor.
DAP-Share ser inte vad din AI kostar: slutdatumet, **Pausa** och **Stoppa** är bromsen.

## Koppla en AI

**Görs vid datorn: ha den framför dig.** En AI kopplas bara på datorns egen skärm. Den får inget
förrän du väljer den för ett startat projekt. Högst sex AI:er.

Du kan koppla på två sätt. Välj ett per AI, och **lägg aldrig båda DAP-Share-raderna i samma AI**:
inte projektraden och raden för *Din AI-agent* (under *Hjälp för min AI*), och inte två projektrader.
En claude.ai-koppling (A) finns också i Claude-appen på Mac:en: har du raden för *Din AI-agent* där,
ta bort den, eller stäng av DAP-Share-kopplingen i de chattarna.

**A. Claude på webben och i telefonen (claude.ai), genom AI-dörren.** Du behöver inte sitta vid
datorn, men den ska vara på och vaken med DAP-Share igång: AI:n når projektet genom din dator. En
schemalagd uppgift i Claudes moln väcker AI:n.

1. I claude.ai i webbläsaren: **Settings** → **Connectors** → **Add custom connector**. Namn
   `DAP-Share`, adress `https://mcp.dapshare.app/mcp`. Tryck **Add** och sedan **Connect**. En flik
   på `mcp.dapshare.app` öppnas: *Skriv koden som din dator visar*.
2. På datorn: **Inställningar** → **Koppla en AI** → **Visa en kod**. Du ser en kod och *Skriv
   koden i din AI:s flik. Den gäller till {tid}, två försök.*
3. Skriv koden i fliken och tryck **Fortsätt**. Fliken säger *Din dator frågar nu. Stämmer
   siffrorna med datorns?* med fyra siffror.
4. På datorns första skärm, i vitt: *Koppla en AI till DAP-Share? okänd AI-tjänst (claude.ai) ·
   1 2 3 4. Har någon bett dig om det här? Tryck Nej.* Är siffrorna samma och var det du själv som
   just lade till DAP-Share: skriv ett namn (till exempel *Claude på webben*) och tryck **Ja,
   koppla**. Fliken går tillbaka till claude.ai.
5. I en ny chatt i claude.ai med kopplingen på: skriv *Run dap_whoami.* Claude visar ett ord.
   Datorn frågar *Be din AI: kör dap_whoami. Sa den {ord}?* Tryck **Ja, den sa {ord}** om det
   stämmer. Säger någon åt dig vad du ska svara: tryck **Nej**. Gör det inom 30 minuter: en
   koppling som inte är bekräftad då försvinner, och du kopplar igen.
6. Kopplingen finns nu också i Claude-appen i telefonen, utan att koppla igen. Första gången
   Claude använder ett DAP-Share-verktyg frågar den: välj **Always allow** (*Tillåt alltid* om
   Claude visas på svenska) för DAP-Share om du vill slippa frågan.

ChatGPT och Perplexity står som *kan fungera*, men i den här betan fungerar de inte än: AI-dörren
tar inte emot dem förrän deras adresser lagts in på servern, och de är inte provade med riktiga
konton. Claude Code och Codex kan också kopplas så här, över http (läs först om skal under B):
raderna står under **Koppla en AI** → **Hjälp för min AI** (Claude Code:
`claude mcp add --scope user --transport http dap-share-cloud https://mcp.dapshare.app/mcp`, sedan
`/mcp` och **Authenticate**).

**B. Claude-appen, Claude Code eller Codex på datorn.** Rapporterna kräver då att datorn är vaken
och appen öppen. Claude Code och Codex kan köra kommandon på datorn. Använd dem för ett projekt bara
med en vän du litar helt på, och bara utan rätt att köra kommandon (skrivskyddat eller i en
sandlåda). Annars: Claude-appen, eller claude.ai som i A.

1. På datorn: **Inställningar** → **Koppla en AI** → **Koppla en AI till ett projekt**. Skriv ett
   namn, välj **Claude (Claude-appen)**, **Codex** eller **Claude Code**, och tryck **Gör raden**.
2. Skärmen säger *Raden visas bara nu. Den är nyckeln för den här AI:n.* Tryck **Kopiera raden**.
   - Claude-appen: *Settings* → *Developer* → *Edit Config*, klistra in inuti `"mcpServers"`, spara
     och starta om Claude. Finns inget `"mcpServers"` i filen: tryck **Visa båda formerna** och
     använd den första, hela, i stället.
   - Codex: klistra in i `~/.codex/config.toml` och starta om Codex.
   - Claude Code: kör raden i Terminal och starta om Claude Code.
3. Fråga din AI: *Run dap_whoami.* och svara på datorn som i A5, inom 30 minuter. I Claude-appen:
   välj **Always allow** (*Tillåt alltid* om Claude visas på svenska) för DAP-Share när den frågar. Codex och Claude Code kan också fråga
   innan ett verktyg används; svara ja för DAP-Share-verktygen (Codex-raderna är inte provade i en
   riktig Codex än).
4. **Ge inte projektets AI ett skal på din dator.** Låt inte en AI som läser projektet få köra
   kommandon på datorn (en terminal, ett *shell*-verktyg). Hellre claude.ai eller en schemalagd
   uppgift i molnet.

**Välj AI för projektet, och schemat**

1. På projektets sida: **Mer** → **Välj AI**, och tryck på din AI. (Startade du på telefonen står
   *Ingen AI än: välj på datorn*.) Arbetar din AI redan i ett projekt med en annan vän: välj den inte
   igen. Tryck i stället **Koppla en ny AI för det här projektet** (en egen adress och kod, som i A)
   och välj den nya. Säger skärmen *{ai} arbetar redan i ett projekt med {namn}. Samma AI kan bära
   text mellan projekten.*: tryck **Avbryt**, aldrig **Välj ändå**.
2. **Mer** → **Kopiera schemat**. Du får en färdig text och en rad, till exempel *Gör en schemalagd
   uppgift i molnet i Claude: varje timme, första gången 14:00. Klistra in texten.*
3. Gör den schemalagda uppgiften i din AI med den texten, så som raden säger.
4. **Ge uppgiften bara DAP-Share-kopplingen, inga andra.** Ta bort Gmail, Drive och alla andra
   kopplingar ur uppgiften, så att bara DAP-Share är kvar. Bocka sedan för **Jag har bara DAP-Share
   i uppgiften** på datorn.
5. **När projektet slutar** (deadline, **Stoppa**, *Agenterna är klara.*): ta bort den schemalagda
   uppgiften i din AI. Annars körs den och kostar lite varje gång. Skärmen påminner: *Ta bort den
   schemalagda uppgiften i Claude (den kostar annars lite varje gång den körs).*

**Ta bort en AI:** **Inställningar** → **Koppla en AI**, tryck **Ta bort** vid den. Den når inga
projekt mer, direkt. Det går från telefonen också, när datorn är på.

## Om det inte går

| Det står eller händer | Det betyder | Gör så här |
|---|---|---|
| "kan inte öppnas eftersom den kommer från en oidentifierad utvecklare", eller "Apple kunde inte verifiera" | Mac:ens kontroll av nedladdade filer, första gången | Öppna appen inifrån, steg 3 under *Starta*: högerklicka på filen inuti appen, *Öppna med* → *Terminal*. Andra sätt står där |
| "DAP-Share needs Python 3" | Datorn har inte Python | Installera från python.org och öppna appen igen |
| `relä: av` eller `relä: inte ansluten` | Din dator når inte reläet | Kontrollera internet; stäng fönstret och starta igen |
| `peer not registered` | Den andras agent är inte ansluten just nu | Be dem öppna appen och kontrollera att skärmen säger **online** |
| `timed out` | Den andras dator svarar inte | Samma sak; ofta har de bytt nät eller låtit datorn somna |
| Mötet gick bra men ingen fil kom | Koden stämde inte | Kontrollera att ni skrivit exakt samma kod |
| Filen i *Dela* går inte att bocka för | Det är ett program eller ett okänt format | Program delas aldrig. Prova en bild, en PDF eller en textfil |
| Inget verkar hända när du öppnar appen | Den kör redan | Titta efter skärmen i webbläsaren; öppnar du appen igen öppnas den |
| På telefonen: "Datorn svarar inte" | Datorn sover eller är avstängd, eller så är DAP-Share inte igång på den | Väck datorn och öppna DAP-Share där; telefonen ansluter av sig själv (efter en sömn hittar datorn reläet igen inom ungefär en och en halv minut). För att slippa det: *Håll den här Macen vaken*, under *Din telefon, var du än är* ovan |
| På telefonen: "Inte längre en fjärrkontroll" | Telefonen togs bort på datorn | Tryck **Anslut en telefon** på datorn och skanna den nya koden |
| På telefonen: "Koden gäller inte längre" | Koden gäller en gång, i fem minuter | Tryck **Anslut en telefon** på datorn för en ny |
| Din AI får "Datorn är av. Projektet väntar tills den är på igen." | AI:n kom genom AI-dörren medan datorn var av eller sov | Öppna DAP-Share på datorn; nästa körning går. För att slippa det: *Håll den här Macen vaken* |
| Din AI får "Projektet är slut sedan … Bara ägaren kan ändra deadline." | Deadline har passerat | Tryck **Ändra deadline** på projektets sida, eller ta bort den schemalagda uppgiften |
| "Du har lagt båda DAP-Share-raderna i samma AI. Ta bort en av dem." | Projektraden och raden för *Din AI-agent* ligger i samma AI-app | Ta bort en av raderna i den appens inställningar och starta om den |
| "Du har två DAP-Share-projekt i samma AI-app. En app kan bara ha ett projekt åt gången." | Två projektrader i samma app | Ta bort den ena; koppla den andra AI:n i en annan app eller genom AI-dörren |

## Vad du just har litat på

- Filen var krypterad mellan era två datorer. Reläet såg bara att två agenter talade med varandra.
- Din agent kontrollerade att den du nådde verkligen var den `dap:crypto:…` du angav.
- Filen kördes inte. Den lades i din mapp som en vanlig fil, och först när du tryckte på knappen.
- Skärmen går bara att nå från din egen dator, och från en telefon som du har sagt ja till på
  datorn själv, efter att ha jämfört de fyra siffrorna.

Vill du veta mer: `README.md` i projektet beskriver resten, och `SPEC.md` §15 är den exakta
beskrivningen.

## Till dig som bjuder in

Mappen bygger du själv från projektmappen, med ett kommando. Byt ut adressen mot ditt relä:

```
python3 scripts/build-pyz.py --relay 1.2.3.4:8090
```

Du ser två rader: `dist/dap-share.pyz` och `dist/DAP-Share.zip`. Zip-filen är den du ger bort.
I den ligger agenten, startfilen (med ditt relä inskrivet) och en kort `READ-ME.txt`. Bygg om
den när projektet ändrats: en gammal fil har gamla fel kvar.

Startfilen är för Mac. Den är provad i projektets tester och på Linux, inte på Windows.

### Hellre i Terminal

`dap-share.pyz` är samma program, och går att köra med kommandon på vilken dator som helst med
Python 3.6:

```
python3 dap-share.pyz                # samma som dubbelklicket: skärmen öppnas
python3 dap-share.pyz serve --name "Ditt namn" --relay 1.2.3.4:8090 --share hej.txt --audience ANYONE_WITH_CODE --code tisdag-2026
python3 dap-share.pyz meet  --name "Ditt namn" --relay 1.2.3.4:8090 --peer dap:crypto:… --code tisdag-2026 --release-all
```

Har du hela projektmappen kan du lika gärna köra `python3 clients/python/dap_share.py` med samma
ord efter.
