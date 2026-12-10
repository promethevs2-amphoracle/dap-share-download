/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
/*
 * The page at /remote/ (docs/REMOTE.md §5): the owner's phone as a remote for their agent. This is
 * the part that is the page itself. It keeps the phone's key and the pairing in IndexedDB, shows
 * what to do until the phone is connected (scan the code on the computer, compare four digits,
 * say yes there), and then lets the screen (screen.js, the same screen the agent serves) ask
 * through the owner's channel instead of http: window.DAP_TRANSPORT.
 *
 * Everything that is not the page (the pairing code, the channel, the line that is kept open,
 * files) is web/remote-core.js, loaded with a dynamic import so that a phone too old for it is
 * told so. Nothing here knows a relay: the pairing code says which one the computer uses.
 *
 * A classic script, written for older browsers than the modules need, so that it at least starts
 * and can say what is missing. Text is Swedish with an English table, as in the screen. Nothing
 * that comes from the computer or from a file is ever put into the page as markup.
 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  // ---- language: as the screen chooses it. ?lang=sv|en wins and is remembered; otherwise the browser's. ----
  var LANG = (function () {
    var l = null;
    try {
      var m = /[?&]lang=(sv|en)\b/.exec(location.search);
      if (m) { l = m[1]; localStorage.setItem("beta-dap_lang", l); } else l = localStorage.getItem("beta-dap_lang");
    } catch (e) { l = null; }
    if (l !== "sv" && l !== "en") l = /^sv\b/i.test(navigator.language || "") ? "sv" : "en";
    return l;
  })();
  var LOCALE = LANG === "en" ? "en-GB" : "sv-SE";
  var EN = {
    "Startar …": "Starting …",
    "Din telefon som fjärrkontroll": "Your phone as a remote",
    "Här når du DAP-Share på din dator, var du än är: samma skärm som på datorn, krypterat hela vägen. Bara en telefon du själv har sagt ja till på datorn kommer in.": "Here you reach DAP-Share on your computer from anywhere: the same screen as on the computer, encrypted all the way. Only a phone you have said yes to on the computer gets in.",
    "Lägg sidan på hemskärmen först": "Put this page on your Home Screen first",
    "Tryck på Dela-knappen i Safari (fyrkanten med pilen).": "Tap the Share button in Safari (the square with the arrow).",
    "Välj Lägg till på hemskärmen.": "Choose Add to Home Screen.",
    "Öppna DAP-Share Beta från hemskärmen och anslut där.": "Open DAP-Share Beta from the Home Screen and connect there.",
    "Ikonen på hemskärmen har sitt eget minne. En anslutning du gör här i webbläsaren följer inte med dit.": "The icon on the Home Screen has a memory of its own. A connection you make here in the browser does not follow it there.",
    "På Android: webbläsarens meny, sedan Lägg till på startskärmen.": "On Android: the browser's menu, then Add to Home screen.",
    "Så ansluter du": "How to connect",
    "På datorn: öppna DAP-Share, gå till Inställningar och tryck Anslut en telefon under Din telefon, var du än är.": "On the computer: open DAP-Share, go to Settings and press Connect a phone under Your phone, from anywhere.",
    "Här: tryck Skanna koden på min dator och rikta kameran mot koden.": "Here: tap Scan the code on my computer and point the camera at the code.",
    "Jämför de fyra siffrorna och svara på datorn.": "Compare the four digits and answer on the computer.",
    "Vad telefonen ska heta på datorn": "What the phone is called on the computer",
    "Skanna koden på min dator": "Scan the code on my computer",
    "…eller klistra in koden som text": "…or paste the code as text",
    "Anslut": "Connect",
    "Rikta kameran mot koden på datorns skärm": "Point the camera at the code on the computer's screen",
    "Du öppnade koden med telefonens egen kamera. Den är inte använd, och den används inte härifrån adressen: tryck Skanna koden på min dator och skanna den en gång till, här i sidan.": "You opened the code with the phone's own camera. It has not been used, and it is not used from the address: tap Scan the code on my computer and scan it once more, here in the page.",
    "Det där var ingen anslutningskod. Koden visas på datorn: Inställningar, Din telefon, var du än är, Anslut en telefon.": "That was not a connection code. The code is shown on the computer: Settings, Your phone, from anywhere, Connect a phone.",
    "Koden kommer från en nyare DAP-Share än den här sidan känner till. Ladda om sidan och försök igen.": "The code comes from a newer DAP-Share than this page knows. Reload the page and try again.",
    "Koden gäller inte längre. Den fungerar en gång, i fem minuter. Tryck Anslut en telefon på datorn för en ny.": "The code no longer works. It works once, for five minutes. Press Connect a phone on the computer for a new one.",
    "Du svarade nej på datorn. Telefonen är inte ansluten.": "You answered no on the computer. The phone is not connected.",
    "Ingen svarade på datorn inom två minuter. Tryck Anslut en telefon på datorn för en ny kod och försök igen.": "Nobody answered on the computer within two minutes. Press Connect a phone on the computer for a new code and try again.",
    "Datorn har redan tre telefoner. Ta bort en av dem på datorn först.": "The computer already has three phones. Remove one of them on the computer first.",
    "Datorn svarar inte. Är den vaken, och är DAP-Share igång på den? Försök sedan igen med en ny kod.": "The computer does not answer. Is it awake, and is DAP-Share running on it? Then try again with a new code.",
    "För många försök från det här nätverket just nu. Vänta en minut och försök igen med en ny kod.": "Too many attempts from this network right now. Wait a minute and try again with a new code.",
    "Telefonen når inte reläet. Har telefonen internet? Försök sedan igen med en ny kod.": "The phone cannot reach the relay. Is the phone online? Then try again with a new code.",
    "Den som svarade är inte datorn som koden kom från. Ingenting skickades. Försök med en ny kod.": "Whoever answered is not the computer the code came from. Nothing was sent. Try with a new code.",
    "Webbläsaren sparar ingenting just nu (privat läge?). Då kan telefonen inte komma ihåg datorn.": "The browser keeps nothing right now (private mode?). Then the phone cannot remember the computer.",
    "Ansluter till datorn …": "Connecting to the computer …",
    "Avbryt": "Cancel",
    "Jämför siffrorna": "Compare the digits",
    "Datorn visar nu en fråga med fyra siffror. Är de samma som här: tryck Ja, tillåt på datorn. Är de inte det: tryck Nej där.": "The computer now shows a question with four digits. If they are the same as here: press Yes, allow on the computer. If they are not: press No there.",
    "Väntar på ditt svar på datorn, högst två minuter …": "Waiting for your answer on the computer, two minutes at most …",
    "datorn": "the computer",
    "Ansluter till {name} …": "Connecting to {name} …",
    "Anslutningen till {name} bröts. Ansluter igen …": "The connection to {name} was lost. Connecting again …",
    "Datorn svarar inte": "The computer does not answer",
    "{name} går inte att nå just nu. Den kan sova eller vara avstängd, eller så är DAP-Share inte igång på den. Väck datorn och öppna DAP-Share där, så ansluter telefonen av sig själv.": "{name} cannot be reached right now. It may be asleep or turned off, or DAP-Share is not running on it. Wake the computer and open DAP-Share there, and the phone connects by itself.",
    "För många försök": "Too many attempts",
    "Reläet har fått för många försök från det här nätverket på kort tid. Adressen delas ofta av flera. Telefonen väntar och försöker igen.": "The relay has had too many attempts from this network in a short time. The address is often shared by several people. The phone waits and tries again.",
    "Ingen anslutning": "No connection",
    "Telefonen når inte reläet. Kontrollera att telefonen har internet.": "The phone cannot reach the relay. Check that the phone is online.",
    "Fel dator svarade": "The wrong computer answered",
    "Den som svarar har inte den nyckel som telefonen känner som {name}. Ingenting har skickats. Händer det igen: glöm den här datorn och anslut på nytt från datorns skärm.": "Whoever answers does not hold the key this phone knows as {name}. Nothing has been sent. If it happens again: forget this computer and connect anew from the computer's screen.",
    "Telefonens nyckel går inte att läsa": "The phone's key cannot be read",
    "Webbläsaren ger inte sidan dess sparade nyckel just nu. Stäng sidan och öppna den igen.": "The browser does not give the page its stored key right now. Close the page and open it again.",
    "Försöker igen om {n} s.": "Trying again in {n} s.",
    "Försöker igen …": "Trying again …",
    "Försök nu": "Try now",
    "Inte längre en fjärrkontroll": "No longer a remote",
    "Den här telefonen är inte längre en fjärrkontroll för {name}: den togs bort på datorn. Vill du ansluta den igen trycker du Anslut en telefon på datorn och skannar den nya koden.": "This phone is no longer a remote for {name}: it was removed on the computer. To connect it again, press Connect a phone on the computer and scan the new code.",
    "OK": "OK",
    "Glöm den här datorn": "Forget this computer",
    "Glömma {name}? Telefonen ansluter inte igen förrän du skannar en ny kod. Datorn har kvar telefonen i sin lista tills du tar bort den där: Inställningar, Din telefon, var du än är, Ta bort.": "Forget {name}? The phone does not connect again until you scan a new code. The computer keeps the phone in its list until you remove it there: Settings, Your phone, from anywhere, Remove.",
    "Ja, glöm": "Yes, forget",
    "Den här telefonen": "This phone",
    "Det här behöver en nyare telefon": "This needs a newer phone",
    "Sidan använder kryptering som den här telefonens webbläsare inte klarar. Uppdatera telefonens system och försök igen.": "The page uses encryption that this phone's browser cannot run. Update the phone's system and try again.",
    "Sidan kom inte igång": "The page did not start",
    "Kontrollera att telefonen har internet och ladda om sidan. Hjälper inte det behöver sidan en nyare telefon: uppdatera telefonens system.": "Check that the phone is online and reload the page. If that does not help, the page needs a newer phone: update the phone's system.",
    "Sidan måste öppnas med https. Öppna dapshare.app/beta/remote.": "The page must be opened over https. Open dapshare.app/beta/remote.",
    "Sidan visas inuti en annan sida, och där används den inte: ett tryck där vore ditt eget tryck på en skärm du inte ser. Öppna dapshare.app/beta/remote direkt.": "The page is shown inside another page, and it is not used there: a press there would be your own press on a screen you cannot see. Open dapshare.app/beta/remote directly.",
    "Ladda om": "Reload",
    "Datorn svarade inte. Försök igen.": "The computer did not answer. Try again.",
    "Filer på datorn": "Files on the computer",
    "Spara till telefonen, eller skicka en fil till datorn.": "Save to your phone, or send a file to the computer.",
    "Tillbaka": "Back",
    "Skicka en fil till datorn": "Send a file to the computer",
    "Till delningsmappen": "To the share folder",
    "Filen hamnar i din delningsmapp på {name}. Högst {max} per fil. Ser dina vänner delningsmappen, så ser de också filen.": "The file lands in your share folder on {name}. At most {max} per file. If your friends see the share folder, they see the file too.",
    "Till biblioteket": "To the library",
    "Din AI-agent väljer ur biblioteket åt dina vänner, och kan dela det den väljer.": "Your AI agent picks from the library for your friends, and may share what it picks.",
    "Datorn har varken delningsmapp eller bibliotek att lägga en fil i.": "The computer has neither a share folder nor a library to put a file in.",
    "Välj filer": "Choose files",
    "Mottaget": "Received",
    "Det du har släppt in på datorn.": "What you have let in on the computer.",
    "Delningsmappen": "The share folder",
    "Det som ligger i din delningsmapp på datorn.": "What is in your share folder on the computer.",
    "Biblioteket": "The library",
    "Det din AI-agent väljer ur åt dina vänner.": "What your AI agent picks from for your friends.",
    "Uppdatera": "Refresh",
    "hämtar listan …": "getting the list …",
    "Tomt.": "Empty.",
    "Projekt": "Project",
    "Din sidas filer i projektet, som molnet har dem. Var och en hämtas när du öppnar den.": "Your side's files in the project, as the cloud holds them. Each one is fetched when you open it.",
    "Listan gick inte att hämta.": "The list could not be fetched.",
    "Spara till telefonen": "Save to phone",
    "Ta bort": "Remove",
    "Ta bort {name} från datorn?": "Remove {name} from the computer?",
    "Ja, ta bort": "Yes, remove",
    "Nej": "No",
    "Flyttad till papperskorgen på {name}.": "Moved to the Trash on {name}.",
    "Flyttad till DAP-Shares egen papperskorg på {name}.": "Moved to DAP-Share's own trash on {name}.",
    "Den ligger i mappen {folder} på datorn.": "It is in the folder {folder} on the computer.",
    "Görs i molnet när datorn når det": "Done in the cloud when the computer reaches it",
    "Datorn svarade inte. Filen kan vara borta eller ligga kvar: titta i listan.": "The computer did not answer. The file may be gone or still there: look at the list.",
    "Datorn kunde inte säga hur det gick. Filen kan vara borta eller ligga kvar: titta i listan.": "The computer could not say how it went. The file may be gone or still there: look at the list.",
    "Tar bort {name} …": "Removing {name} …",
    "En fil håller på att tas bort: det görs om datorn svarar igen inom två minuter.": "A file is being removed: that is done if the computer answers again within two minutes.",
    "Datorn har en äldre DAP-Share, som inte lägger filer i biblioteket. Ingenting skickades. Uppdatera DAP-Share på datorn.": "The computer has an older DAP-Share, which does not put files in the library. Nothing was sent. Update DAP-Share on the computer.",
    "större än {max}: kan inte hämtas hit": "larger than {max}: cannot be fetched here",
    "Hämtar från datorn …": "Fetching from the computer …",
    "Skickar till datorn …": "Sending to the computer …",
    "väntar på sin tur": "waiting for its turn",
    "{a} av {b}": "{a} of {b}",
    "Hela filen är hämtad. Tryck för att spara den på telefonen.": "The whole file has been fetched. Tap to save it on the phone.",
    "Spara eller dela": "Save or share",
    "Ladda ner": "Download",
    "Framme på datorn, i delningsmappen, som {name}.": "Arrived on the computer, in the share folder, as {name}.",
    "Framme på datorn, i biblioteket, som {name}.": "Arrived on the computer, in the library, as {name}.",
    "Datorn tar emot det sista …": "The computer is taking in the last of it …",
    "Avbrutet. Ingenting sparades.": "Stopped. Nothing was saved.",
    "Anslutningen bröts i sista stund. Filen kan ha kommit fram: titta i listan över delningsmappen innan du skickar den igen.": "The connection was lost at the very end. The file may have arrived: look in the list of the share folder before you send it again.",
    "Anslutningen bröts i sista stund. Filen kan ha kommit fram: titta i listan över biblioteket innan du skickar den igen.": "The connection was lost at the very end. The file may have arrived: look in the list of the library before you send it again.",
    "Läggs på plats …": "Being put in place …",
    "Sidan kom inte hela vägen fram. Kontrollera att telefonen har internet och ladda om sidan.": "The page did not arrive whole. Check that the phone has internet and reload the page.",
    "Håll sidan öppen tills det är klart.": "Keep the page open until it is done.",
    "Filen finns inte kvar på datorn.": "The file is no longer on the computer.",
    "Datorn sa nej: ": "The computer said no: ",
    "Filen är större än {max}.": "The file is larger than {max}.",
    "Filen är tom.": "The file is empty.",
    "Överföringen bröts innan filen var hel. Ingenting sparades. Försök igen.": "The transfer was cut before the file was whole. Nothing was saved. Try again.",
    "En fil i taget: vänta tills den förra är klar.": "One file at a time: wait until the one before is done.",
    "Telefonen kunde inte läsa filen.": "The phone could not read the file.",
    "Datorn går inte att nå just nu.": "The computer cannot be reached right now.",
    "Det gick inte ({code}).": "It did not work ({code}).",
    "Telefon": "Phone",
    "Datorn svarar igen": "The computer is answering again",
    "Datorn känner inte igen den här telefonen längre. Det som telefonen hade kvar att skicka är skickat.": "The computer no longer knows this phone. What the phone had left to send has been sent.",
    "Glöm datorn": "Forget the computer",
    "Den här telefonen är utestängd. Släpp in den igen på datorn.": "This phone is shut out. Let it back in on the computer.",
    "Den här telefonen stängdes ute ur molnet av {name}. Släpp in den igen på datorn.": "This phone was shut out of the cloud by {name}. Let it back in on the computer.",
    "Den här telefonen stängdes ute ur molnet av {name} {time}. Släpp in den igen på datorn.": "This phone was shut out of the cloud by {name} at {time}. Let it back in on the computer.",
    "Var det inte du? Stäng ute {name} också": "Was it not you? Shut out {name} too",
    "en låskod": "a lock code",
    "Den här telefonen är borttagen från molnet. Den fungerar fortfarande när datorn är på.": "This phone was removed from the cloud. It still works when the computer is on.",
    "Håll DAP-Share öppen tills filen är uppe": "Keep DAP-Share open until the file is up",
    "Hämtar ur molnet …": "Fetching from the cloud …",
    "Öppna med…": "Open with…",
    "Spara går när datorn är på": "Saving works when the computer is on",
    "Väntar på datorn": "Waits for the computer",
    "Görs när datorn är på": "Done when the computer is on",
    "Frigörs i molnet när datorn är på": "Freed in the cloud when the computer is on",
    "Telefonen sa nej: ": "The phone said no: ",
    "Datorn känner inte igen den här telefonen längre. Det här kom aldrig fram: {what}. Trycker du Glöm datorn försvinner det från telefonen.": "The computer no longer knows this phone. This never arrived: {what}. If you press Forget the computer, it is gone from the phone.",
    "{n} beslut": "{n} decisions",
    "Stäng ute {name}? Den kommer inte åt molnet förrän du släpper in den på datorn.": "Shut out {name}? It cannot reach the cloud until you let it back in on the computer.",
    "Ja, stäng ute": "Yes, shut out",
    "ett beslut": "a decision",
    "Väntar på att skickas": "Waits to be sent",
    "Skickar till molnet …": "Sending to the cloud …",
    "Har du ingen dator?": "No computer?",
    "Jag har bara en telefon": "I only have a phone",
    "Lägg först till sidan på hemskärmen och öppna den därifrån": "First add the page to your Home Screen and open it from there",
    "Den här webbläsaren kan inte hålla nycklar säkert": "This browser cannot keep keys safely",
    "Den här sidan har inget moln att be om": "This page has no cloud to ask",
    "Bara en telefon.": "Only a phone.",
    "DAP-Share kan köras helt i den här telefonen. Dina nycklar görs här och finns bara i den här ikonens minne.": "DAP-Share can run entirely in this phone. Your keys are made here and exist only in this icon's memory.",
    "DAP-Share kan köras helt i den här telefonen. Dina nycklar görs här och finns bara i den här telefonens webbläsare.": "DAP-Share can run entirely in this phone. Your keys are made here and exist only in this phone's browser.",
    "Tappar du telefonen, tar bort ikonen eller rensar webbplatsdata är din DAP-Share borta, och ingen, inte heller vi, kan öppna det som ligger förseglat i molnet, utom med en återställningskod som du kan göra nu eller senare.": "If you lose the phone, remove the icon or clear website data, your DAP-Share is gone, and nobody, not us either, can open what lies sealed in the cloud, except with a recovery code you can make now or later.",
    "Vänner hämtar det du delar även när telefonen är av, i 30 dagar efter att du senast öppnade DAP-Share. Att träffas, hitta folk och dela med en kod går bara medan den här sidan är öppen.": "Friends fetch what you share even when the phone is off, for 30 days after you last opened DAP-Share. Meeting people, finding people and sharing with a code work only while this page is open.",
    "Ingen AI-agent väljer åt dig här.": "No AI agent picks for you here.",
    "Molnet kräver en inbjudan: en vän som redan har det lägger till dig som vän när ni träffas, med sin dator på eller med bara en telefon som du. En vän kan bjuda in fem personer i månaden.": "The cloud needs an invitation: a friend who already has it adds you as a friend when you meet, with their computer on or with only a phone like you. A friend can invite five people a month.",
    "Når ingen av dina enheter molnet på 180 dagar raderas allt där.": "If none of your devices reaches the cloud for 180 days, everything there is deleted.",
    "Gör min DAP-Share här": "Make my DAP-Share here",
    "Gör nycklarna …": "Making the keys …",
    "Det gick inte att göra din DAP-Share här": "Your DAP-Share could not be made here",
    "Klart. Det här är din adress:": "Done. This is your address:",
    "Visa min adress": "Show my address",
    "Adressen är kopierad": "The address is copied",
    "Filer i molnet": "Files in the cloud",
    "Spara till telefonen, eller lägg en fil i molnet.": "Save to the phone, or put a file in the cloud.",
    "Filen hamnar i din delningsmapp i molnet. Högst {max} per fil. Ser dina vänner delningsmappen, så ser de också filen.": "The file lands in your share folder in the cloud. At most {max} per file. If your friends see the share folder, they see the file too.",
    "Kopiera": "Copy",
    "Försök igen.": "Try again.",
    "Fortsätt": "Continue",
    "Har du en kod?": "Do you have a code?",
    "Koppla till din dator": "Connect to your computer",
    "Skriv återställningskoden på datorn först. Skanna sedan koden som datorn visar, här nedanför. Telefonen är din DAP-Share tills datorn har sagt ja.": "Type the recovery code on the computer first. Then scan the code the computer shows, here below. The phone is your DAP-Share until the computer has said yes.",
    "Avbryt, fortsätt utan dator": "Cancel, go on without a computer",
    "Gör en återställningskod nu?": "Make a recovery code now?",
    "Med koden kan en ny telefon, eller en dator, bli din DAP-Share igen om den här försvinner. Den som har koden kan bli du.": "With the code a new phone, or a computer, can become your DAP-Share again if this one is gone. Whoever has the code can become you.",
    "Ja": "Yes",
    "Senare": "Later",
    "Det där är ingen återställningskod. Titta på koden igen: 40 tecken, i åtta grupper.": "That is not a recovery code. Look at the code again: 40 characters, in eight groups.",
    "Molnet har ingen säkerhetskopia för den koden. Den kan ha tagits tillbaka: av en nyare kod, eller av en dator som tog över med den.": "The cloud has no backup for that code. It may have been taken back: by a newer code, or by a computer that took over with it.",
    "Telefonen når inte molnet just nu. Har telefonen internet? Koden gäller fortfarande. Försök igen om en stund.": "The phone cannot reach the cloud right now. Does the phone have internet? The code still holds. Try again in a while.",
    "Din adress svaras just nu av en dator eller telefon som är din DAP-Share, inte av molnet. Försök igen när den är av. Har en dator tagit över med koden gäller koden inte längre.": "Your address is answered right now by a computer or phone that is your DAP-Share, not by the cloud. Try again when that one is off. If a computer took over with the code, the code no longer holds.",
    "Koden är noterad, men inte i molnet än. Den läggs dit så snart telefonen når molnet. Till dess gäller din förra kod: släng den inte än.": "The code is noted, but not in the cloud yet. It is put there as soon as the phone reaches the cloud. Until then your previous code holds: do not throw it away yet.",
    "Koden är noterad, men inte i molnet än. Den läggs dit så snart telefonen når molnet.": "The code is noted, but not in the cloud yet. It is put there as soon as the phone reaches the cloud.",
    "Koden läggs i molnet när molnet är gjort.": "The code is put in the cloud once the cloud is made.",
    "Säkerhetskopian går inte att öppna med den koden.": "The backup cannot be opened with that code.",
    "Gör koden …": "Making the code …",
    "Det stämmer inte. Titta på koden igen.": "That does not match. Look at the code again.",
    "Koden är sparad.": "The code is kept.",
    "Den visas inte igen. Förvara den där ingen annan ser den.": "It is not shown again. Keep it where nobody else sees it.",
    "Din återställningskod": "Your recovery code",
    "Skriv ut eller skriv av den. Den som har koden kan bli du.": "Print it or copy it out. Whoever has the code can become you.",
    "Skriv grupp {a} och grupp {b} här, så vet vi att du har den:": "Type group {a} and group {b} here, so we know you have it:",
    "Grupp {n}": "Group {n}",
    "Klar": "Done",
    "Koden gick inte att göra": "The code could not be made",
    "Återställningskoden, 40 tecken": "The recovery code, 40 characters",
    "Hämtar din DAP-Share …": "Fetching your DAP-Share …",
    "Skriv in återställningskoden, eller skanna den. Telefonen blir då din DAP-Share igen, med samma adress och samma vänner.": "Type in the recovery code, or scan it. The phone then becomes your DAP-Share again, with the same address and the same friends.",
    "Skanna koden": "Scan the code",
    "Välkommen tillbaka": "Welcome back",
    "Har någon din gamla telefon upplåst kan de göra allt du kan. Då är det enda säkra att börja om med en ny adress och lägga till vännerna igen.": "If somebody has your old phone unlocked, they can do everything you can. Then the only safe thing is to start again with a new address and add your friends again.",
    "Koden du använde har setts. Gör en ny, så tas den gamla bort ur molnet.": "The code you used has been seen. Make a new one, and the old one is taken out of the cloud.",
    "Gör en ny återställningskod": "Make a new recovery code",
    "Datorn har inte hörts av sedan {date}. Vill du fortsätta från den här telefonen? Du får en ny adress, och varje vän får frågan om de godtar den.": "The computer has not been heard from since {date}. Do you want to go on from this phone? You get a new address, and every friend is asked whether they accept it.",
    "Det som finns i molnet följer med. Ingen blir din vän på nytt utan att själv säga ja.": "What is in the cloud comes along. Nobody becomes your friend again without saying yes themselves.",
    "Ja, fortsätt härifrån": "Yes, go on from here",
    "Inte nu": "Not now",
    "Gör din nya adress …": "Making your new address …",
    "Klart. Din nya adress:": "Done. Your new address:",
    "Dina vänner får frågan om de godtar den, var och en på sin egen skärm.": "Your friends are asked whether they accept it, each on their own screen.",
    "Det gick inte att fortsätta härifrån": "Could not go on from here",
    "Din nya adress är gjord, men telefonen kunde inte spara allt. Försök igen.": "Your new address is made, but the phone could not save everything. Try again.",
    "Försök igen": "Try again",
    "Det är för tidigt: molnet väntar 30 dagar efter att datorns sista kort gick ut.": "It is too early: the cloud waits 30 days after the computer's last card ran out.",
    "Datorn har sagt att en annan telefon, eller ingen, ska ta över.": "The computer has said that another phone, or none, is to take over.",
    "Datorn svarar. Då behövs ingen ny adress.": "The computer answers. Then no new address is needed.",
    "Telefonen når inte molnet just nu. Försök igen om en stund.": "The phone cannot reach the cloud right now. Try again in a while.",
    "English": "Svenska"
  };
  /** Marks a Swedish text that is translated where it is shown, so that every text of the page is written as a literal handed to t or to N. */
  var N = function (sv) { return sv; };
  function t(sv, vars) {
    var out = LANG === "en" && EN[sv] !== undefined ? EN[sv] : sv;
    if (vars) for (var k in vars) out = out.split("{" + k + "}").join(vars[k]);
    return out;
  }

  /** An element with text and children; never markup from a string. */
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    var k;
    if (props) for (k in props) {
      if (k === "text") e.textContent = props[k];
      else if (k === "click") e.addEventListener("click", props[k]);
      else if (k === "class") e.className = props[k];
      else if (props[k] !== false && props[k] != null) e.setAttribute(k, props[k] === true ? "" : props[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  var p = function (text, cls) { return el("p", { text: text, class: cls || null }); };
  var kb = function (n) { return n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " kB" : (n / 1048576).toFixed(1).replace(/\.0$/, "") + " MB"; };

  var cover = $("remote");
  var body = $("remoteBody");
  var filesBox = $("remoteFiles");
  var core = null;    // web/remote-core.js, once it has loaded
  var remote = null;  // the remote it makes: the pairing, the main line, files
  var screen = null;  // window.dapShare, once screen.js has run
  var tick = null;    // the clock that counts down to the next attempt
  var dpage = null;   // the page as a device (web/device.js, docs/CLOUD.md §10.1), where the browser can be one
  var opage = null;   // the page as the owner with only a phone (web/owner.js, docs/CLOUD.md §11), where it can be one
  var ownerOn = false; // this page is the owner's: the screen is answered from the vault, as the owner key, and there is no computer
  /** The page is a device now (the computer does not answer), or the owner's own: the screen is answered from the cloud. */
  function asDevice() { return ownerOn || !!(dpage && dpage.mode() === "device"); }
  /** What the files view asks through: the computer while it answers, the device while the page is one. */
  function via() { return asDevice() ? dpage : remote; }

  /** While the cover or the files are in front, the screen behind them is put away: it is not scrolled to or tabbed into. */
  function covered() {
    document.body.classList.toggle("rcovered", !cover.hidden || !filesBox.hidden);
  }
  function show(kids) {
    clearInterval(tick);
    tick = null;
    while (body.firstChild) body.removeChild(body.firstChild);
    kids.forEach(function (c) { if (c) body.appendChild(c); });
    cover.hidden = false;
    cover.scrollTop = 0;
    covered();
  }
  // The first act: the line that time alone would have shown (remote.html) is taken away.
  show([p(t("Startar …"), "rwait")]);

  // ---- a pairing code in the address: a camera app opened the QR code as a link, or somebody sent
  // the owner a link that looks like one. It is taken out of the address at once (so that it is not
  // kept in the history or in a Home Screen icon) and it is not used: a computer is only ever
  // connected to by a code the owner scans or pastes here, in the page. ----
  var pasted = "";
  var fromCamera = false;
  function takeFromAddress(address) {
    var at = String(address || "").indexOf("#");
    var h = at === -1 ? "" : String(address).slice(at + 1);
    if (!/^1\.[A-Za-z0-9_-]{43}\./.test(h)) return false;
    fromCamera = true;
    try { if (location.hash) history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* the address stays; nothing else depends on it */ }
    return true;
  }
  takeFromAddress(location.href);
  // The same when the page was open already and only the part after the # changed.
  window.addEventListener("hashchange", function (ev) {
    if (takeFromAddress(ev.newURL) && remote && remote.state.phase === "none") firstScreen(remote.state.why);
  });

  // ---- what the phone calls itself on the computer's screen ----
  var apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var standalone = navigator.standalone === true || !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  var phoneName = (function () {
    var kept = null;
    try { kept = localStorage.getItem("beta-dap_remote_name"); } catch (e) { kept = null; }
    if (kept) return kept.slice(0, 40);
    var ua = navigator.userAgent;
    return /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (apple && !/iPhone|iPod/.test(ua)) ? "iPad" : /Android/.test(ua) ? "Android" : t("Telefon");
  })();
  function setName(v) {
    phoneName = String(v || "").trim().slice(0, 40);
    try { localStorage.setItem("beta-dap_remote_name", phoneName); } catch (e) { /* asked again next time */ }
  }

  // ---- what is kept: the phone's key and the pairing, in IndexedDB (a key the page cannot read out is stored as it is) ----
  var db = null;
  function openDb() {
    if (!db) {
      db = new Promise(function (resolve, reject) {
        var r;
        try { r = indexedDB.open("beta-dap-share-remote", 1); } catch (e) { return reject(e); }
        r.onupgradeneeded = function () { r.result.createObjectStore("kept"); };
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error || new Error("IndexedDB")); };
        r.onblocked = function () { reject(new Error("IndexedDB is blocked")); };
      });
      db.catch(function () { db = null; }); // asked again the next time something is kept
    }
    return db;
  }
  function inStore(mode, fn) {
    return openDb().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx = d.transaction("kept", mode);
        var rq = fn(tx.objectStore("kept"));
        tx.oncomplete = function () { resolve(rq.result); }; // when it is really written, not when it was asked for
        tx.onerror = tx.onabort = function () { reject(tx.error || rq.error || new Error("IndexedDB")); };
      });
    });
  }
  var storage = {
    get: function (key) { return inStore("readonly", function (s) { return s.get(key); }); },
    set: function (key, value) { return inStore("readwrite", function (s) { return s.put(value, key); }).then(function () {}); },
    delete: function (key) { return inStore("readwrite", function (s) { return s.delete(key); }).then(function () {}); }
  };

  // ---- the door the screen asks through (docs/REMOTE.md §5). It is set before the screen's script
  // starts, so the screen never fetches anything; while there is no line, a question fails at once. ----
  window.DAP_TRANSPORT = function (method, name, what) {
    if (asDevice()) return dpage.transport(method, name, what);
    if (remote) return remote.transport(method, name, what);
    var e = new Error("the page is still starting");
    e.code = "not-connected";
    e.remote = true;
    return Promise.reject(e);
  };
  // ---- the three folders at the top of the screen (docs/SCREEN.md §1). A phone has no Finder to show
  // the computer's folders in: a press there opens this page's own view of the files on the
  // computer, at that place. Set before the screen's script starts, as the door above is. ----
  window.DAP_FOLDER = function (place) { openFiles(String(place)); };
  // ---- the meeting window of an owner with only a phone (docs/CLOUD.md §11.3): the screen says what
  // is in front (Add a friend; a share with a code being made or shown), and every press counts. ----
  var frontNow = [];
  window.DAP_FRONT = function (list) {
    frontNow = Array.isArray(list) ? list.slice() : [];
    if (ownerOn && opage && opage.front) opage.front(frontNow);
  };
  document.addEventListener("click", function () { if (ownerOn && opage && opage.press) opage.press(); }, true);
  // A question the screen asked when the line went away: said in a word, not left as an error nobody sees.
  window.addEventListener("unhandledrejection", function (ev) {
    if (!ev.reason || ev.reason.remote !== true) return;
    ev.preventDefault();
    if (screen && remote && remote.state.phase === "connected") screen.toast(t("Datorn svarade inte. Försök igen."));
  });

  // ---- forgetting the computer: asked twice, as the screen asks before it removes a phone ----
  function reload() { location.reload(); }
  function forgetControl(name) {
    var box = el("div", { class: "rforget" });
    var first = el("button", { class: "quiet tiny", type: "button", text: t("Glöm den här datorn"), click: function () {
      first.hidden = true;
      sure.hidden = false;
    } });
    var sure = el("div", { hidden: true }, [
      el("p", { class: "small", text: t("Glömma {name}? Telefonen ansluter inte igen förrän du skannar en ny kod. Datorn har kvar telefonen i sin lista tills du tar bort den där: Inställningar, Din telefon, var du än är, Ta bort.", { name: name || t("datorn") }) }),
      el("div", { class: "rbtns" }, [
        el("button", { class: "danger tiny", type: "button", "data-forget-yes": "1", text: t("Ja, glöm"), click: function () {
          // The page starts over: the screen behind the cover must not keep showing the computer that was forgotten.
          if (remote) remote.forget().then(function () { return dpage ? dpage.forget() : null; }).then(reload, reload);
        } }),
        el("button", { class: "quiet tiny", type: "button", text: t("Avbryt"), click: function () { sure.hidden = true; first.hidden = false; } })
      ])
    ]);
    box.appendChild(first);
    box.appendChild(sure);
    return box;
  }

  // ---- the first screen: no computer yet ----
  var WHY = {
    "not-a-code": N("Det där var ingen anslutningskod. Koden visas på datorn: Inställningar, Din telefon, var du än är, Anslut en telefon."),
    "newer-code": N("Koden kommer från en nyare DAP-Share än den här sidan känner till. Ladda om sidan och försök igen."),
    unknown: N("Koden gäller inte längre. Den fungerar en gång, i fem minuter. Tryck Anslut en telefon på datorn för en ny."),
    declined: N("Du svarade nej på datorn. Telefonen är inte ansluten."),
    expired: N("Ingen svarade på datorn inom två minuter. Tryck Anslut en telefon på datorn för en ny kod och försök igen."),
    full: N("Datorn har redan tre telefoner. Ta bort en av dem på datorn först."),
    unreachable: N("Datorn svarar inte. Är den vaken, och är DAP-Share igång på den? Försök sedan igen med en ny kod."),
    "slow-down": N("För många försök från det här nätverket just nu. Vänta en minut och försök igen med en ny kod."),
    "no-connection": N("Telefonen når inte reläet. Har telefonen internet? Försök sedan igen med en ny kod."),
    mismatch: N("Den som svarade är inte datorn som koden kom från. Ingenting skickades. Försök med en ny kod."),
    storage: N("Webbläsaren sparar ingenting just nu (privat läge?). Då kan telefonen inte komma ihåg datorn.")
  };
  function connect(text) {
    var code = String(text || "").trim();
    if (!code || !remote) return;
    pasted = "";
    fromCamera = false;
    remote.pair(code).then(function () {
      // Asked once the phone is a remote: that the browser does not clear what the page keeps when space runs short.
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* not offered here */ }
    }, function () { /* the state says why, and the first screen shows it */ });
  }
  function scan() {
    if (!screen) return;
    var hint = $("scanHint");
    var was = hint.textContent;
    var back = function () { hint.textContent = was; $("scanClose").removeEventListener("click", back); };
    hint.textContent = t("Rikta kameran mot koden på datorns skärm");
    $("scanClose").addEventListener("click", back);
    screen.startScan(function (text) { back(); connect(text); });
  }
  function firstScreen(why) {
    var nameIn = el("input", { id: "remoteName", maxlength: "40", autocomplete: "off", value: phoneName });
    nameIn.addEventListener("input", function () { setName(nameIn.value); });
    var codeIn = el("input", { id: "remoteCode", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: t("…eller klistra in koden som text"), value: pasted });
    codeIn.addEventListener("input", function () { pasted = codeIn.value; });
    codeIn.addEventListener("keydown", function (e) { if (e.key === "Enter") connect(codeIn.value); });
    show([
      // docs/CLOUD.md §11.6: an owner's page that waits to be paired to the computer that took over with its code.
      joiningNow ? el("div", { class: "rcard rfirst", id: "ownerJoining" }, [
        el("h3", { text: t("Koppla till din dator") }),
        p(t("Skriv återställningskoden på datorn först. Skanna sedan koden som datorn visar, här nedanför. Telefonen är din DAP-Share tills datorn har sagt ja.")),
        el("button", { class: "quiet", type: "button", id: "ownerJoinCancel", text: t("Avbryt, fortsätt utan dator"), click: function () {
          opage.cancelJoin().then(function (o) { joiningNow = false; if (o) enterOwner(null); else firstScreen(null); }, function () { reload(); });
        } })
      ]) : null,
      // docs/CLOUD.md §11.1: a person with no computer is offered the page as their DAP-Share.
      opage && ownerConfigured && !joiningNow ? el("div", { class: "rcard rfirst", id: "ownerOffer" }, [
        el("h3", { text: t("Har du ingen dator?") }),
        el("button", { class: "big", type: "button", id: "ownerOnly", text: t("Jag har bara en telefon"), click: ownerIntro }),
        el("button", { class: "quiet tiny", type: "button", id: "ownerHasCode", text: t("Har du en kod?"), click: function () { recoverScreen(null); } })
      ]) : null,
      el("h2", { text: t("Din telefon som fjärrkontroll") }),
      p(t("Här når du DAP-Share på din dator, var du än är: samma skärm som på datorn, krypterat hela vägen. Bara en telefon du själv har sagt ja till på datorn kommer in.")),
      why && WHY[why] ? el("div", { class: "rcard rwhy", id: "remoteWhy", "data-why": why }, [p(t(WHY[why]))]) : null,
      fromCamera ? el("div", { class: "rcard rwhy", id: "remoteFromCamera" }, [p(t("Du öppnade koden med telefonens egen kamera. Den är inte använd, och den används inte härifrån adressen: tryck Skanna koden på min dator och skanna den en gång till, här i sidan."))]) : null,
      // Safari and the Home Screen icon keep separate storage: the pairing is made where it will be used.
      standalone ? null : el("div", { class: "rcard rfirst", id: "remoteHome" }, [
        el("h3", { text: t("Lägg sidan på hemskärmen först") }),
        el("ol", null, [
          el("li", { text: t("Tryck på Dela-knappen i Safari (fyrkanten med pilen).") }),
          el("li", { text: t("Välj Lägg till på hemskärmen.") }),
          el("li", { text: t("Öppna DAP-Share Beta från hemskärmen och anslut där.") })
        ]),
        el("p", { class: "small", text: t("Ikonen på hemskärmen har sitt eget minne. En anslutning du gör här i webbläsaren följer inte med dit.") }),
        apple ? null : el("p", { class: "small", text: t("På Android: webbläsarens meny, sedan Lägg till på startskärmen.") })
      ]),
      el("div", { class: "rcard" }, [
        el("h3", { text: t("Så ansluter du") }),
        el("ol", null, [
          el("li", { text: t("På datorn: öppna DAP-Share, gå till Inställningar och tryck Anslut en telefon under Din telefon, var du än är.") }),
          el("li", { text: t("Här: tryck Skanna koden på min dator och rikta kameran mot koden.") }),
          el("li", { text: t("Jämför de fyra siffrorna och svara på datorn.") })
        ])
      ]),
      el("label", { class: "fld" }, [el("span", { class: "small", text: t("Vad telefonen ska heta på datorn") }), nameIn]),
      el("button", { class: "big", type: "button", id: "remoteScan", text: t("Skanna koden på min dator"), click: scan }),
      el("div", { class: "rpaste" }, [codeIn, el("button", { class: "quiet", type: "button", id: "remoteConnect", text: t("Anslut"), click: function () { connect(codeIn.value); } })]),
      el("p", { class: "rfoot" }, [el("a", { href: "?lang=" + (LANG === "en" ? "sv" : "en"), text: t("English") })])
    ]);
  }

  // ---- an owner with only a phone (docs/CLOUD.md §11.1, §11.2): what it means, said whole before anything is made ----
  var ownerConfigured = false;
  var joiningNow = false; // the owner's page waits to be paired to a computer (§11.6)
  var devicePage = null; // the page as a device, kept aside while the page is the owner's
  var ownerHold = false; // the address is shown once made (§11.2): the screen waits for Fortsätt
  var OWNER_WHY = {
    home: N("Lägg först till sidan på hemskärmen och öppna den därifrån"),
    crypto: N("Den här webbläsaren kan inte hålla nycklar säkert"),
    service: N("Den här sidan har inget moln att be om")
  };
  function ownerIntro() {
    show([p(t("Startar …"), "rwait")]);
    opage.offer().then(function (can) {
      var text = can && !can.can ? OWNER_WHY[can.why] || OWNER_WHY.crypto : null;
      show([
        el("h2", { text: t("Bara en telefon."), id: "ownerIntro" }),
        p(apple ? t("DAP-Share kan köras helt i den här telefonen. Dina nycklar görs här och finns bara i den här ikonens minne.") : t("DAP-Share kan köras helt i den här telefonen. Dina nycklar görs här och finns bara i den här telefonens webbläsare.")),
        p(t("Tappar du telefonen, tar bort ikonen eller rensar webbplatsdata är din DAP-Share borta, och ingen, inte heller vi, kan öppna det som ligger förseglat i molnet, utom med en återställningskod som du kan göra nu eller senare.")),
        p(t("Vänner hämtar det du delar även när telefonen är av, i 30 dagar efter att du senast öppnade DAP-Share. Att träffas, hitta folk och dela med en kod går bara medan den här sidan är öppen.")),
        p(t("Ingen AI-agent väljer åt dig här.")),
        p(t("Molnet kräver en inbjudan: en vän som redan har det lägger till dig som vän när ni träffas, med sin dator på eller med bara en telefon som du. En vän kan bjuda in fem personer i månaden.")),
        p(t("Når ingen av dina enheter molnet på 180 dagar raderas allt där.")),
        text ? el("div", { class: "rcard rwhy", id: "ownerCannot", "data-why": can.why }, [p(t(text))])
          : el("button", { class: "big", type: "button", id: "ownerMake", text: t("Gör min DAP-Share här"), click: ownerMake }),
        el("div", { class: "rbtns" }, [el("button", { class: "quiet", type: "button", id: "ownerBack", text: t("Tillbaka"), click: function () { firstScreen(null); } })])
      ]);
    }, function () { firstScreen(null); });
  }
  function ownerMake(ev) {
    if (ev && ev.target) ev.target.disabled = true;
    show([p(t("Gör nycklarna …"), "rwait")]);
    opage.make().then(function (made) {
      // The page's own device key is the remote's identity (§11.2, 3): a computer that joins later names this page by it.
      var keep = made && made.device ? storage.set("identity", { public_key: made.device.public_key, privateKey: made.device.privateKey, wrapped: made.device.wrapped }) : Promise.resolve();
      return keep.then(function () { enterOwner(made.dap_id); }, function () { enterOwner(made.dap_id); });
    }, function (e) {
      var text = OWNER_WHY[e && e.code] || N("Försök igen.");
      show([
        el("h2", { text: t("Det gick inte att göra din DAP-Share här"), id: "ownerFailed" }),
        p(t(text), "small"),
        el("div", { class: "rbtns" }, [el("button", { type: "button", text: t("Tillbaka"), click: function () { firstScreen(null); } })])
      ]);
    });
  }
  /** The page is the owner's from now on (§11.2): its address at once, then the screen, answered from the vault. */
  function enterOwner(madeId, tookOver) {
    ownerOn = true;
    joiningNow = false;
    dpage = opage; // what the page does as a device (the files, the cover) it does as the owner's, from the vault
    window.dapDevice = opage;
    window.dapOwner = opage;
    window.DAP_RECOVERY_CODE = codeScreen;
    window.DAP_JOIN = joinComputer;
    if (opage.front) opage.front(frontNow);
    ownerTexts();
    if (madeId) {
      ownerHold = true;
      var copied = el("p", { class: "small", hidden: true, text: t("Adressen är kopierad") });
      var qr = el("canvas", { id: "ownerMadeQr", width: "220", height: "220", hidden: true });
      return show([
        el("h2", { text: tookOver ? t("Klart. Din nya adress:") : t("Klart. Det här är din adress:"), id: "ownerMade", "data-took-over": tookOver ? "1" : null }),
        el("p", { class: "mono", id: "ownerMadeId", text: madeId }),
        tookOver ? p(t("Dina vänner får frågan om de godtar den, var och en på sin egen skärm."), "small") : null,
        el("div", { class: "rbtns" }, [
          el("button", { class: "quiet", type: "button", id: "ownerMadeCopy", text: t("Kopiera"), click: function () {
            try { navigator.clipboard.writeText(madeId).then(function () { copied.hidden = false; }, function () {}); } catch (e) { /* the text is there to copy by hand */ }
          } }),
          el("button", { class: "quiet", type: "button", id: "ownerMadeQrBtn", text: t("Visa min adress"), click: function () {
            qr.hidden = false;
            if (screen && screen.drawQr) { try { screen.drawQr(madeId, qr); } catch (e) { /* the text is there */ } }
          } })
        ]),
        copied,
        qr,
        // §11.2: the recovery code is offered at once (§11.7), and can be made later in Settings.
        el("div", { class: "rcard", id: "ownerCodeOffer" }, [
          el("h3", { text: t("Gör en återställningskod nu?") }),
          p(t("Med koden kan en ny telefon, eller en dator, bli din DAP-Share igen om den här försvinner. Den som har koden kan bli du."), "small"),
          el("div", { class: "rbtns" }, [
            el("button", { type: "button", id: "ownerCodeYes", text: t("Ja"), click: function () { codeScreen(); } }),
            el("button", { class: "quiet", type: "button", id: "ownerContinue", text: t("Senare"), click: function () { ownerHold = false; deviceCover(); } })
          ])
        ])
      ]);
    }
    deviceCover();
  }

  // ---- the recovery code (docs/CLOUD.md §11.7): shown once, on the page and never on the screen, taken as noted when two groups are typed back ----
  var CODE_WHY = {
    code: N("Det där är ingen återställningskod. Titta på koden igen: 40 tecken, i åtta grupper."),
    "no-backup": N("Molnet har ingen säkerhetskopia för den koden. Den kan ha tagits tillbaka: av en nyare kod, eller av en dator som tog över med den."),
    unreachable: N("Telefonen når inte molnet just nu. Har telefonen internet? Koden gäller fortfarande. Försök igen om en stund."),
    elsewhere: N("Din adress svaras just nu av en dator eller telefon som är din DAP-Share, inte av molnet. Försök igen när den är av. Har en dator tagit över med koden gäller koden inte längre."),
    backup: N("Säkerhetskopian går inte att öppna med den koden."),
    home: N("Lägg först till sidan på hemskärmen och öppna den därifrån"),
    crypto: N("Den här webbläsaren kan inte hålla nycklar säkert"),
    service: N("Den här sidan har inget moln att be om")
  };
  function codeScreen() {
    if (!opage || !ownerOn) return;
    ownerHold = true;
    show([p(t("Gör koden …"), "rwait")]);
    opage.makeCode().then(function (c) {
      var a = el("input", { id: "ownerCodeA", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: "9" });
      var b = el("input", { id: "ownerCodeB", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", maxlength: "9" });
      var wrong = el("p", { class: "small", id: "ownerCodeWrong", hidden: true, text: t("Det stämmer inte. Titta på koden igen.") });
      var qr = el("canvas", { id: "ownerCodeQr", width: "240", height: "240" });
      var done = function () {
        opage.confirmCode([a.value, b.value]).then(function (r) {
          if (!r || !r.ok) { wrong.hidden = false; return; }
          // Before the cloud is made, it is put there then; with a code before it at the deputy, that one holds until then (§11.7).
          var text = !r.cloud ? N("Koden läggs i molnet när molnet är gjort.") : r.before ? N("Koden är noterad, men inte i molnet än. Den läggs dit så snart telefonen når molnet. Till dess gäller din förra kod: släng den inte än.") : N("Koden är noterad, men inte i molnet än. Den läggs dit så snart telefonen når molnet.");
          show([
            el("h2", { text: t("Koden är sparad."), id: "ownerCodeDone" }),
            p(t("Den visas inte igen. Förvara den där ingen annan ser den.")),
            // Not at the deputy yet (§11.7): the code before it is the one there, so it is not thrown away yet.
            r.waiting ? el("p", { id: "ownerCodeWaiting", "data-before": r.before ? "1" : "0", text: t(text) }) : null,
            el("button", { class: "big", type: "button", id: "ownerCodeOk", text: t("Fortsätt"), click: function () { ownerHold = false; deviceCover(); } })
          ]);
        }, function () { wrong.hidden = false; });
      };
      show([
        el("h2", { text: t("Din återställningskod"), id: "ownerCode" }),
        el("p", { class: "mono", id: "ownerCodeText", text: c.groups.join(" ") }),
        qr,
        p(t("Skriv ut eller skriv av den. Den som har koden kan bli du.")),
        p(t("Skriv grupp {a} och grupp {b} här, så vet vi att du har den:", { a: c.ask[0], b: c.ask[1] }), "small"),
        el("label", { class: "fld" }, [el("span", { class: "small", text: t("Grupp {n}", { n: c.ask[0] }) }), a]),
        el("label", { class: "fld" }, [el("span", { class: "small", text: t("Grupp {n}", { n: c.ask[1] }) }), b]),
        wrong,
        el("div", { class: "rbtns" }, [
          el("button", { type: "button", id: "ownerCodeCheck", text: t("Klar"), click: done }),
          el("button", { class: "quiet", type: "button", id: "ownerCodeCancel", text: t("Avbryt"), click: function () { opage.cancelCode(); ownerHold = false; deviceCover(); } })
        ])
      ]);
      if (screen && screen.drawQr) { try { screen.drawQr(c.qr, qr); } catch (e) { qr.hidden = true; } } else qr.hidden = true;
    }, function () {
      show([
        el("h2", { text: t("Koden gick inte att göra"), id: "ownerCodeFailed" }),
        el("div", { class: "rbtns" }, [el("button", { type: "button", text: t("Tillbaka"), click: function () { ownerHold = false; deviceCover(); } })])
      ]);
    });
  }
  /** *Har du en kod?* (§11.7): typed or scanned here, in the page; the page becomes that owner again. */
  function recoverScreen(why) {
    // A refusal this screen has no sentence for is the line's (§11.7): never "no backup", which would say the code is dead.
    var text = why ? CODE_WHY[why] || CODE_WHY.unreachable : null;
    var codeIn = el("textarea", { id: "ownerRecoverCode", rows: "3", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", placeholder: t("Återställningskoden, 40 tecken") });
    var go = function (typed) {
      show([p(t("Hämtar din DAP-Share …"), "rwait")]);
      opage.recover(typed).then(function (made) {
        // The page's own new device key is the remote's identity (§11.2, 3), as after *Gör min DAP-Share här*.
        var keep = made && made.device ? storage.set("identity", { public_key: made.device.public_key, privateKey: made.device.privateKey, wrapped: made.device.wrapped }) : Promise.resolve();
        return keep.then(function () { welcomeBack(made.dap_id); }, function () { welcomeBack(made.dap_id); });
      }, function (e) { recoverScreen((e && e.code) || "unreachable"); });
    };
    show([
      el("h2", { text: t("Har du en kod?"), id: "ownerRecover" }),
      p(t("Skriv in återställningskoden, eller skanna den. Telefonen blir då din DAP-Share igen, med samma adress och samma vänner.")),
      why ? el("div", { class: "rcard rwhy", id: "ownerRecoverWhy", "data-why": why }, [p(t(text))]) : null,
      codeIn,
      el("div", { class: "rbtns" }, [
        el("button", { type: "button", id: "ownerRecoverGo", text: t("Fortsätt"), click: function () { go(codeIn.value); } }),
        screen && screen.startScan ? el("button", { class: "quiet", type: "button", id: "ownerRecoverScan", text: t("Skanna koden"), click: function () { screen.startScan(function (text) { go(text); }); } }) : null,
        el("button", { class: "quiet", type: "button", id: "ownerRecoverBack", text: t("Tillbaka"), click: function () { firstScreen(null); } })
      ])
    ]);
  }
  /** After a recovery (§11.7): *Välkommen tillbaka*, what a recovery does not do, and a new code offered. */
  function welcomeBack(id) {
    ownerHold = true; // the cover stays for the welcome (enterOwner would lift it)
    enterOwner(null);
    show([
      el("h2", { text: t("Välkommen tillbaka"), id: "ownerWelcome" }),
      el("p", { class: "mono", text: id }),
      p(t("Har någon din gamla telefon upplåst kan de göra allt du kan. Då är det enda säkra att börja om med en ny adress och lägga till vännerna igen.")),
      p(t("Koden du använde har setts. Gör en ny, så tas den gamla bort ur molnet."), "small"),
      el("div", { class: "rbtns" }, [
        el("button", { type: "button", id: "ownerWelcomeCode", text: t("Gör en ny återställningskod"), click: function () { codeScreen(); } }),
        el("button", { class: "quiet", type: "button", id: "ownerWelcomeOk", text: t("Senare"), click: function () { ownerHold = false; deviceCover(); } })
      ])
    ]);
  }
  /** *Koppla till en dator* (§11.6): the page waits to be paired as a remote of the computer that took over; it is the owner until the computer's card names it. */
  function joinComputer() {
    if (!opage || !devicePage) return;
    opage.join().then(function () {
      ownerOn = false;
      joiningNow = true;
      dpage = devicePage;
      window.dapDevice = dpage;
      window.DAP_RECOVERY_CODE = null;
      window.DAP_JOIN = null;
      remote.start();
      firstScreen(null);
    }, function () {});
  }
  /** What this page adds to the screen, said as the owner's: files are in the cloud, and there is no computer to forget. */
  function ownerTexts() {
    var go = $("goFiles");
    if (go) {
      var spans = go.querySelectorAll("span > b, span > .small");
      if (spans[0]) spans[0].textContent = t("Filer i molnet");
      if (spans[1]) spans[1].textContent = t("Spara till telefonen, eller lägg en fil i molnet.");
    }
    var forget = $("remoteForget");
    if (forget) forget.hidden = true;
  }

  // ---- what is wrong, in plain words, and when the next attempt is ----
  function failure(s) {
    var name = s.name || t("datorn");
    var texts = s.why === "storage"
      ? [N("Telefonens nyckel går inte att läsa"), N("Webbläsaren ger inte sidan dess sparade nyckel just nu. Stäng sidan och öppna den igen.")]
      : s.phase === "slow-down" ? [N("För många försök"), N("Reläet har fått för många försök från det här nätverket på kort tid. Adressen delas ofta av flera. Telefonen väntar och försöker igen.")]
      : s.phase === "no-connection" ? [N("Ingen anslutning"), N("Telefonen når inte reläet. Kontrollera att telefonen har internet.")]
      : s.phase === "mismatch" ? [N("Fel dator svarade"), N("Den som svarar har inte den nyckel som telefonen känner som {name}. Ingenting har skickats. Händer det igen: glöm den här datorn och anslut på nytt från datorns skärm.")]
      : s.phase === "shut" ? [N("Datorn svarar inte"), N("Den här telefonen är utestängd. Släpp in den igen på datorn.")]
      : [N("Datorn svarar inte"), N("{name} går inte att nå just nu. Den kan sova eller vara avstängd, eller så är DAP-Share inte igång på den. Väck datorn och öppna DAP-Share där, så ansluter telefonen av sig själv.")];
    var next = el("p", { class: "small", id: "remoteNext" });
    var count = function () {
      var left = Math.ceil((s.retryAt - Date.now()) / 1000);
      next.textContent = left > 0 ? t("Försöker igen om {n} s.", { n: left }) : t("Försöker igen …");
    };
    show([
      el("h2", { text: t(texts[0]), id: "remoteProblem", "data-phase": s.phase }),
      p(t(texts[1], { name: name })),
      next,
      carriedNote(),
      el("div", { class: "rbtns" }, [el("button", { type: "button", id: "remoteRetry", text: t("Försök nu"), click: function () { if (remote) remote.retryNow(); } })]),
      el("div", { class: "rbtns" }, [forgetControl(name)])
    ]);
    count();
    tick = setInterval(count, 1000);
  }

  /** On the cover while a press on Ja, ta bort waits for the computer: it is asked again when the line is up (§3.1), and the owner is told so. */
  function carriedNote() {
    return removing ? el("p", { class: "small", id: "remoteCarried", text: t("En fil håller på att tas bort: det görs om datorn svarar igen inom två minuter.") }) : null;
  }

  function reveal() {
    if (!screen) return; // the screen's script has not come yet: its loading calls this again
    var done = function () {
      if (!remote || remote.state.phase !== "connected") return;
      cover.hidden = true;
      covered();
    };
    // The screen is asked to draw what the computer says now, and only then is the cover taken away.
    try { Promise.resolve(screen.refresh()).then(done, done); } catch (e) { done(); }
  }

  function onState(s) {
    if (incomplete) return;
    // The take-over's question (docs/CLOUD.md §11.8) stays until it is answered, or the computer answers after all.
    if (takeHold && s.phase !== "connected") return;
    takeHold = false;
    // While the page is a device the screen stays in front: the computer is knocked for behind it (docs/CLOUD.md §10.1).
    if (asDevice() && s.phase !== "gone") return deviceCover();
    if (s.phase === "connected") {
      clearInterval(tick);
      tick = null;
      // A list that could not be fetched, or a removal nobody could tell the end of, while the
      // line was down: the lists are asked for again now, so "look at the list" has a list.
      if (unsure && !filesBox.hidden) loadLists();
      return reveal();
    }
    if (s.phase === "starting") return show([p(t("Startar …"), "rwait")]);
    if (s.phase === "none") return firstScreen(s.why);
    if (s.phase === "pairing") {
      return show([
        el("h2", { text: t("Jämför siffrorna") }),
        el("div", { class: "rdigits", id: "remoteDigits", text: s.digits }),
        p(t("Datorn visar nu en fråga med fyra siffror. Är de samma som här: tryck Ja, tillåt på datorn. Är de inte det: tryck Nej där.")),
        p(t("Väntar på ditt svar på datorn, högst två minuter …"), "small"),
        el("div", { class: "rbtns" }, [el("button", { class: "quiet", type: "button", id: "remoteCancel", text: t("Avbryt"), click: function () { remote.cancelPairing(); } })])
      ]);
    }
    if (s.phase === "connecting") {
      if (s.pairing) {
        return show([
          p(t("Ansluter till datorn …"), "rwait"),
          el("div", { class: "rbtns" }, [el("button", { class: "quiet", type: "button", id: "remoteCancel", text: t("Avbryt"), click: function () { remote.cancelPairing(); } })])
        ]);
      }
      var name = s.name || t("datorn");
      return show([
        el("p", { class: "rwait", id: "remoteConnecting", text: t(s.lost ? N("Anslutningen till {name} bröts. Ansluter igen …") : N("Ansluter till {name} …"), { name: name }) }),
        carriedNote(),
        el("div", { class: "rbtns" }, [forgetControl(name)])
      ]);
    }
    if (s.phase === "gone") {
      return show([
        el("h2", { text: t("Inte längre en fjärrkontroll"), id: "remoteGone" }),
        p(t("Den här telefonen är inte längre en fjärrkontroll för {name}: den togs bort på datorn. Vill du ansluta den igen trycker du Anslut en telefon på datorn och skannar den nya koden.", { name: s.name || t("datorn") })),
        el("div", { class: "rbtns" }, [el("button", { type: "button", id: "remoteGoneOk", text: t("OK"), click: reload })])
      ]);
    }
    return failure(s); // unreachable, slow-down, no-connection, mismatch
  }

  // ---- the page as a device (docs/CLOUD.md §10.1, §10.12): the cover only for what the device must say before anything ----
  var backTimer = null;
  function whoShut(by) {
    if (!by) return t("datorn");
    if (by.key === "owner") return t("datorn");
    if (by.key === "lock") return t("en låskod");
    return by.name || t("Telefon");
  }
  /** When the deputy shut this key (shut_at of DEPUTY_OK, §10.11): the time today, else the day and the time; "" when the deputy did not say. */
  function shutAt(iso) {
    var at = typeof iso === "string" ? Date.parse(iso) : NaN;
    if (isNaN(at)) return "";
    var d = new Date(at);
    var hm = d.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? hm : d.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }).replace(/\.$/, "") + " " + hm;
  }
  /** *Var det inte du? Stäng ute <namn> också*, asked again in the row as every shut is (§10.11): posted only on [Ja, stäng ute]. */
  var shutBackAsked = false; // the question is open: the cover, drawn again at every change, keeps it open
  function shutBackRow(who) {
    var ask = el("div", { class: "rbtns", hidden: shutBackAsked }, [el("button", { class: "danger", type: "button", id: "deviceShutBack", text: t("Var det inte du? Stäng ute {name} också", { name: who }), click: function () {
      shutBackAsked = true;
      ask.hidden = true;
      sure.hidden = false;
    } })]);
    var sure = el("div", { class: "rsure", id: "deviceShutBackSure", hidden: !shutBackAsked }, [
      el("p", { class: "small", text: t("Stäng ute {name}? Den kommer inte åt molnet förrän du släpper in den på datorn.", { name: who }) }),
      el("div", { class: "rbtns" }, [
        el("button", { class: "danger", type: "button", id: "deviceShutBackYes", text: t("Ja, stäng ute"), click: function (e) {
          e.target.disabled = true;
          shutBackAsked = false;
          dpage.shutBack().then(deviceCover, deviceCover);
        } }),
        el("button", { class: "quiet", type: "button", id: "deviceShutBackNo", text: t("Nej"), click: function () { shutBackAsked = false; sure.hidden = true; ask.hidden = false; } })
      ])
    ]);
    return el("div", {}, [ask, sure]);
  }
  /** As a device: the screen in front, but for a phone shut out of the cloud, which says so and asks nothing more (§10.11). */
  function deviceCover() {
    if (!asDevice() || ownerHold || takeHold) return;
    var v = dpage.view();
    if (v && v.shut) {
      var by = v.shut.shut_by ? { key: v.shut.shut_by, name: dpage.deviceName(v.shut.shut_by) } : null;
      var who = whoShut(by);
      return show([
        el("h2", { text: shutAt(v.shut.shut_at) ? t("Den här telefonen stängdes ute ur molnet av {name} {time}. Släpp in den igen på datorn.", { name: who, time: shutAt(v.shut.shut_at) }) : t("Den här telefonen stängdes ute ur molnet av {name}. Släpp in den igen på datorn.", { name: who }), id: "deviceShut" }),
        v.shut.shut_back && by && by.key !== "owner" && by.key !== "lock" ? shutBackRow(who) : null
      ]);
    }
    if (!screen) return;
    var done = function () { if (asDevice() && !(dpage.view() && dpage.view().shut)) { cover.hidden = true; covered(); } };
    try { Promise.resolve(screen.refresh()).then(done, done); } catch (e) { done(); }
  }
  /** What the device says on its own: the mode it changed to, and why. */
  function onMode(mode, why) {
    if (incomplete) return;
    clearTimeout(backTimer);
    if (mode === "takeover") return takeOverScreen(why);
    if (mode === "device") return deviceCover();
    if (mode === "remote" && why === "back") {
      // Said for a moment, and then the computer's own screen (§10.1).
      show([p(t("Datorn svarar igen"), "rwait")]);
      body.firstChild.id = "deviceBack";
      backTimer = setTimeout(function () { if (remote) onState(remote.state); }, 2000);
      return;
    }
    if (mode === "gone" && why && why.was === "device") {
      // Said as sent only when nothing is left; otherwise by name what never arrived, kept until *Glöm datorn* (§10.1).
      var what = (why.files || []).slice();
      if (why.queue) what.push(t("{n} beslut", { n: why.queue }));
      var text = why.sent ? t("Datorn känner inte igen den här telefonen längre. Det som telefonen hade kvar att skicka är skickat.") : t("Datorn känner inte igen den här telefonen längre. Det här kom aldrig fram: {what}. Trycker du Glöm datorn försvinner det från telefonen.", { what: what.join(", ") || t("ett beslut") });
      return show([
        el("h2", { text: t("Inte längre en fjärrkontroll"), id: "remoteGone" }),
        el("p", { id: "remoteGoneText", text: text }),
        el("div", { class: "rbtns" }, [el("button", { type: "button", id: "remoteGoneOk", text: t("Glöm datorn"), click: function () {
          Promise.resolve(why.sent ? null : dpage.forget()).then(reload, reload);
        } })])
      ]);
    }
  }
  // ---- the successor (docs/CLOUD.md §11.8): asked only once the page's own check of its succession holds ----
  var TAKE_WHY = {
    early: N("Det är för tidigt: molnet väntar 30 dagar efter att datorns sista kort gick ut."),
    serial: N("Datorn har sagt att en annan telefon, eller ingen, ska ta över."),
    alive: N("Datorn svarar. Då behövs ingen ny adress."),
    asked: N("Telefonen når inte molnet just nu. Försök igen om en stund."),
    unreachable: N("Telefonen når inte molnet just nu. Försök igen om en stund.")
  };
  function dayOf(iso) {
    var at = typeof iso === "string" ? Date.parse(iso) : NaN;
    return isNaN(at) ? "" : new Date(at).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
  }
  var takeHold = false; // the question is on the cover: nothing else draws over it until it is answered
  function takeOverScreen(info) {
    if (ownerOn || !dpage || !opage) return;
    takeHold = true;
    show([
      el("h2", { id: "takeOverAsk", text: t("Datorn har inte hörts av sedan {date}. Vill du fortsätta från den här telefonen? Du får en ny adress, och varje vän får frågan om de godtar den.", { date: dayOf(info && info.since) }) }),
      p(t("Det som finns i molnet följer med. Ingen blir din vän på nytt utan att själv säga ja."), "small"),
      el("div", { class: "rbtns" }, [
        el("button", { class: "big", type: "button", id: "takeOverYes", text: t("Ja, fortsätt härifrån"), click: takeOverGo }),
        el("button", { class: "quiet", type: "button", id: "takeOverNo", text: t("Inte nu"), click: function () { takeHold = false; if (asDevice()) deviceCover(); else if (remote) onState(remote.state); } })
      ])
    ]);
  }
  function takeOverGo(ev) {
    if (ev && ev.target) ev.target.disabled = true;
    show([p(t("Gör din nya adress …"), "rwait")]);
    dpage.takeOver().then(function (made) {
      // The page's own new device key is the remote's identity (§11.2, 3); the old computer's pairing goes.
      var keep = made && made.device ? storage.set("identity", { public_key: made.device.public_key, privateKey: made.device.privateKey, wrapped: made.device.wrapped }) : Promise.resolve();
      var done = function () { return opage.start().then(function () { takeHold = false; enterOwner(made.dap_id, true); }); };
      return keep.then(function () { return storage.delete("pairing"); }).then(done, done);
    }).then(null, function (e) {
      var code = e && typeof e.code === "string" ? e.code : "";
      var text = (code && TAKE_WHY[code]) || TAKE_WHY.unreachable;
      var begun = typeof dpage.takeOverBegun === "function" ? dpage.takeOverBegun().then(null, function () { return false; }) : Promise.resolve(false);
      return begun.then(function (yes) {
        // The service made the new address and the owner said yes: the page is no longer the old
        // computer's device; it is finished here, never sent back to the device cover (review of 3b-3).
        if (yes) {
          return show([
            el("h2", { text: t("Det gick inte att fortsätta härifrån"), id: "takeOverFailed", "data-why": code, "data-begun": "1" }),
            p(t("Din nya adress är gjord, men telefonen kunde inte spara allt. Försök igen."), "small"),
            el("div", { class: "rbtns" }, [el("button", { class: "big", type: "button", id: "takeOverRetry", text: t("Försök igen"), click: takeOverGo })])
          ]);
        }
        show([
          el("h2", { text: t("Det gick inte att fortsätta härifrån"), id: "takeOverFailed", "data-why": code }),
          p(t(text), "small"),
          el("div", { class: "rbtns" }, [el("button", { type: "button", id: "takeOverBack", text: t("OK"), click: function () { takeHold = false; if (asDevice()) deviceCover(); else if (remote) onState(remote.state); } })])
        ]);
      });
    });
  }

  /** A device taken off the card (§10.3) says so once; the page goes on as a remote. */
  var removedTold = false;
  function onDeviceChange() {
    if (!dpage) return;
    var v = dpage.view();
    if (asDevice()) return deviceCover();
    if (v && v.removed && !removedTold) {
      var told = false;
      try { told = localStorage.getItem("beta-dap_device_removed") === "1"; } catch (e) { told = false; }
      removedTold = true;
      if (told) return;
      try { localStorage.setItem("beta-dap_device_removed", "1"); } catch (e) { /* said again next time */ }
      show([
        p(t("Den här telefonen är borttagen från molnet. Den fungerar fortfarande när datorn är på."), "rwait"),
        el("div", { class: "rbtns" }, [el("button", { type: "button", id: "deviceRemovedOk", text: t("OK"), click: function () { if (remote) onState(remote.state); } })])
      ]);
      body.firstChild.id = "deviceRemoved";
    }
  }

  // ---- files: what is on the computer, to the phone or to the computer's trash; and a file from
  // the phone to the computer's share folder or its library ----
  var working = false; // a file is on its way: one at a time
  var waiting = [];    // files chosen to send, in order, each with the place it is meant for
  var removing = false; // a file is being removed: one at a time, and none while a file is on its way
  var removingRow = null; // ... and its row, which says so until the computer has answered
  var urls = [];       // addresses made for fetched files, given back when their rows go
  var jobsBox = null;
  var listBoxes = {};
  var rows = {};       // the rows of each list, to put a question that was left open away
  var fetching = {};   // how many times each list is being asked for right now: its rows are from before, and nothing in them can be pressed
  var unsure = false;  // a list could not be fetched, or a removal ended with nobody knowing how: asked again when the line is up
  var saidBoxes = {};  // above each list: what became of the file that was last removed there
  var whereBoxes = {}; // the choice of where a file from the phone lands: { label, input } for each place
  var sentTo = [];     // the places files are being sent to: their lists are asked for again when the last one is done
  // What the agent has and knows, as its state says (asked whenever the lists are). Until it
  // has answered, what every agent does: a file from the phone goes to the share folder.
  var can = { share: true, library: false, remove: false };
  var shown = null;    // the place a folder button asked for: kept in view while the lists above it fill
  var CARDS = ["share", "received", "library"]; // the cards and their lists, in the order of the screen's three folders
  var projectBox = null; // the card of a project's files (docs/AGENTS.md §3.8, §7.1: "project:<id>" on a phone), above the three
  var projectPlace = null; // the place of the project card in front, or null
  var projectTitle = null;
  var loads = 0;       // how many times the lists have been asked for
  function fileWhy(e, max, place) {
    var code = e && e.code;
    var text;
    // An agent that did not say it would put the file in the library got no byte of it (remote-core.js, upload).
    if (code === "refused" && e.reason === "place") return t("Datorn har en äldre DAP-Share, som inte lägger filer i biblioteket. Ingenting skickades. Uppdatera DAP-Share på datorn.");
    if (code === "refused" && e.device !== undefined) return t("Telefonen sa nej: ") + (screen ? screen.trServer(e.message) : e.message);
    if (code === "refused") return e.status === 404 ? t("Filen finns inte kvar på datorn.") : t("Datorn sa nej: ") + (screen ? screen.trServer(e.message) : e.message);
    if (code === "too-big") return t("Filen är större än {max}.", { max: max });
    if (code === "empty") return t("Filen är tom.");
    if (code === "cut") return t("Överföringen bröts innan filen var hel. Ingenting sparades. Försök igen.");
    if (code === "cancelled") return t("Avbrutet. Ingenting sparades.");
    if (code === "unsure") {
      text = place === "library" ? N("Anslutningen bröts i sista stund. Filen kan ha kommit fram: titta i listan över biblioteket innan du skickar den igen.") : N("Anslutningen bröts i sista stund. Filen kan ha kommit fram: titta i listan över delningsmappen innan du skickar den igen.");
      return t(text);
    }
    if (code === "one-at-a-time") return t("En fil i taget: vänta tills den förra är klar.");
    if (code === "unreadable") return t("Telefonen kunde inte läsa filen.");
    if (e && e.kind) return t("Datorn går inte att nå just nu.");
    return t("Det gick inte ({code}).", { code: String(code || (e && e.message) || e) });
  }
  /** One line in the list of what is being moved: a name, a bar, a word, and what can be pressed. */
  function job(name) {
    var bar = el("i");
    var word = el("div", { class: "small rword", text: t("väntar på sin tur") });
    var btns = el("div", { class: "rbtns" });
    var row = el("div", { class: "rjob", "data-job": name }, [el("b", { text: name }), el("div", { class: "rbar" }, [bar]), word, btns]);
    jobsBox.appendChild(row);
    jobsBox.hidden = false;
    var clear = function () { while (btns.firstChild) btns.removeChild(btns.firstChild); };
    return {
      row: row,
      progress: function (done, size, what) {
        bar.style.width = (size ? Math.floor((done / size) * 100) : 100) + "%";
        word.textContent = what + " " + t("{a} av {b}", { a: kb(done), b: kb(size) }) + ". " + t("Håll sidan öppen tills det är klart.");
      },
      say: function (text) { word.textContent = text; },
      stoppable: function (stop) { clear(); btns.appendChild(el("button", { class: "quiet tiny", type: "button", "data-job-stop": "1", text: t("Avbryt"), click: stop })); },
      unstoppable: function () { clear(); },
      end: function (state, text, more) {
        clear();
        row.setAttribute("data-state", state);
        bar.style.width = state === "done" ? "100%" : bar.style.width;
        word.textContent = text;
        (more || []).forEach(function (b) { if (b) btns.appendChild(b); });
      }
    };
  }
  function clearJobs() {
    if (working || waiting.length) return;
    urls.splice(0).forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) { /* gone already */ } });
    while (jobsBox.firstChild) jobsBox.removeChild(jobsBox.firstChild);
    jobsBox.hidden = true;
  }
  // A phone that locks its screen suspends the page and the file's line ends with it: while a
  // file is on its way the screen is kept on, where the browser can (Safari 16.4 and later).
  var awake = null;
  function keepAwake(on) {
    try {
      if (on && !awake && navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request("screen").then(function (lock) {
          if (working) awake = lock; else lock.release();
        }, function () {});
      } else if (!on && awake) { awake.release(); awake = null; }
    } catch (e) { awake = null; }
  }
  /** One thing at a time: while a file is on its way or one is being removed, no file in the lists can be saved or removed. */
  function busy() { return working || waiting.length > 0 || removing; }
  function freeze() {
    var off = busy();
    (projectPlace ? [projectPlace] : []).concat(CARDS).forEach(function (place) {
      if (!listBoxes[place]) return;
      // (A list that is being asked for again shows what was there before: nothing of that can be pressed.)
      var old = off || fetching[place] > 0;
      [].forEach.call(listBoxes[place].querySelectorAll("button[data-save], button[data-remove], button[data-remove-yes]"), function (b) { b.disabled = old; });
    });
  }
  /** Every question that was left open in a place's rows is put away: Ja, ta bort is only ever pressed after Ta bort, in the same look at the list. */
  function settle(place) {
    (rows[place] || []).forEach(function (row) { if (row !== removingRow) row.back(); });
  }
  /** A place's list is about to be asked for: until it has come, its rows are what was there before. */
  function hold(place) {
    fetching[place] = (fetching[place] || 0) + 1;
    settle(place);
    freeze();
  }
  function setWorking(on) {
    working = on;
    keepAwake(on);
    freeze();
  }
  /** A file of the vault to the phone, as a device (docs/CLOUD.md §10.10): only on the press, whole and checked, never shown in the page. */
  function deviceFetch(place, f) {
    clearJobs();
    var j = job(f.name);
    setWorking(true);
    dpage.download({ place: place, name: f.name, onProgress: function (got, size) { j.progress(got, size, t("Hämtar ur molnet …")); } }).then(function (r) {
      // (A project's file is listed by its path and handed out under its own name, r.name.)
      var offer = dpage.handOut(r.name || f.name, r.bytes, { canDownload: typeof HTMLAnchorElement === "function" && "download" in HTMLAnchorElement.prototype });
      if (offer.program) return j.end("done", t("Väntar på datorn"));
      var save = function () {
        if (offer.save === "share") return navigator.share({ files: [offer.file] }).catch(function () {});
        // A download: a blob of plain bytes, its address only the href of a link clicked once, and given back at once.
        var url = URL.createObjectURL(new Blob([r.bytes], { type: "application/octet-stream" }));
        var a = el("a", { download: r.name || f.name, href: url });
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      };
      j.end("done", offer.open || offer.save ? t("Hela filen är hämtad. Tryck för att spara den på telefonen.") : t("Spara går när datorn är på"), [
        offer.open ? el("button", { type: "button", "data-job-open": "1", text: t("Öppna med…"), click: function () { navigator.share({ files: [offer.open] }).catch(function () {}); } }) : null,
        offer.save ? el("button", { type: "button", "data-job-share": "1", text: t("Spara eller dela"), click: save }) : null
      ]);
    }, function (e) {
      j.end("failed", fileWhy(e, kb(core.MAX_FILE)));
    }).then(function () { setWorking(false); });
  }
  function fetchFile(place, f) {
    if (busy() || !remote) return;
    if (asDevice()) return deviceFetch(place, f);
    clearJobs();
    var max = kb(core.MAX_FILE);
    var j = job(f.name);
    var stop = typeof AbortController === "function" ? new AbortController() : null;
    // A large file is put away a few megabytes at a time, so that the page never holds it twice.
    var parts = [];
    var some = [];
    var held = 0;
    setWorking(true);
    if (stop) j.stoppable(function () { stop.abort(); });
    remote.download({
      place: place, name: f.name, signal: stop ? stop.signal : null,
      onChunk: function (c) { some.push(c); held += c.length; if (held >= 4194304) { parts.push(new Blob(some)); some = []; held = 0; } },
      onProgress: function (got, size) { j.progress(got, size, t("Hämtar från datorn …")); }
    }).then(function () {
      if (some.length) parts.push(new Blob(some));
      // Handed to the phone as a kind it shows without running anything, or as plain bytes (remote-core.js, safeType).
      var blob = new Blob(parts, { type: core.safeType(f.name) });
      var url = URL.createObjectURL(blob);
      urls.push(url);
      var link = el("a", { class: "rsave", href: url, download: f.name, text: t("Ladda ner") });
      var file = null;
      try { file = new File([blob], f.name, { type: blob.type }); } catch (e) { file = null; }
      var share = null;
      try { if (file && navigator.canShare && navigator.canShare({ files: [file] })) share = file; } catch (e) { share = null; }
      j.end("done", t("Hela filen är hämtad. Tryck för att spara den på telefonen."), [
        share ? el("button", { type: "button", "data-job-share": "1", text: t("Spara eller dela"), click: function () {
          navigator.share({ files: [share] }).catch(function (e) { if (!e || e.name !== "AbortError") link.click(); });
        } }) : null,
        link
      ]);
    }, function (e) {
      j.end("failed", fileWhy(e, max));
    }).then(function () { setWorking(false); });
  }
  function sendNext() {
    if (working || !remote) return;
    // All of them have been tried: what is now in the places they were sent to.
    if (!waiting.length) return void sentTo.splice(0).forEach(function (place) { loadList(place); });
    var item = waiting.shift();
    if (sentTo.indexOf(item.place) === -1) sentTo.push(item.place);
    var max = kb(core.MAX_FILE);
    // (A file that is empty or over the ceiling is refused by remote-core.js before any line is opened, and said below.)
    var stop = typeof AbortController === "function" ? new AbortController() : null;
    var cloud = asDevice();
    setWorking(true);
    if (stop && !cloud) item.job.stoppable(function () { stop.abort(); });
    via().upload({
      data: item.file, name: item.file.name, place: item.place, signal: stop ? stop.signal : null,
      onProgress: function (sent, size, committed) {
        // As a device the file is sealed and put to the cloud: the page must stay open until it is up (§10.12).
        if (cloud) return sent >= size - 1 ? item.job.say(t("Skickar till molnet …") + " " + t("Håll DAP-Share öppen tills filen är uppe")) : item.job.progress(sent, size, t("Håll DAP-Share öppen tills filen är uppe"));
        // Until the phone has said "put it in place" Cancel leaves nothing on the computer;
        // after that it would come too late, so it is no longer offered.
        if (committed) { item.job.unstoppable(); item.job.say(t("Läggs på plats …")); }
        else if (sent >= size) item.job.say(t("Datorn tar emot det sista …"));
        else item.job.progress(sent, size, t("Skickar till datorn …"));
      }
    }).then(function (r) {
      // As a device the file is up in the cloud; the computer puts it in the folder when it is on (§10.7).
      if (cloud) return item.job.end("done", r.name + ": " + t("Görs när datorn är på"));
      var text = item.place === "library" ? N("Framme på datorn, i biblioteket, som {name}.") : N("Framme på datorn, i delningsmappen, som {name}.");
      item.job.end("done", t(text, { name: r.name }));
    }, function (e) {
      item.job.end("failed", fileWhy(e, max, item.place));
    }).then(function () {
      setWorking(false);
      sendNext();
    });
  }
  /** The card of the place that was asked for, at the top of the view: under the row with Tillbaka, which stays in sight. */
  function bring() {
    if (!shown || filesBox.hidden) return;
    var top = filesBox.querySelector(".rtop");
    var under = top ? top.offsetHeight : 0;
    [].forEach.call(filesBox.querySelectorAll("[data-place]"), function (card) {
      if (card.getAttribute("data-place") === shown) filesBox.scrollTop += card.getBoundingClientRect().top - filesBox.getBoundingClientRect().top - under - 12;
    });
  }
  /** The card that was asked for is marked, so that a press is answered also where nothing can move; no place, no mark. */
  function mark(place) {
    [].forEach.call(filesBox.querySelectorAll("[data-place]"), function (card) { card.classList.toggle("rasked", card.getAttribute("data-place") === place); });
  }
  function closeFiles() {
    filesBox.hidden = true;
    CARDS.forEach(settle); // a question left open does not wait behind the screen for the next time the view is opened
    shown = null;
    covered();
    window.scrollTo(0, 0);
  }
  /** Above a place's list: what became of the file that was last removed there. Its row is gone by then.
   *  Said in the screen's own passing line as well, which is in sight however far down the list the row was. */
  function say(place, state, file, text, more) {
    var box = saidBoxes[place];
    while (box.firstChild) box.removeChild(box.firstChild);
    box.hidden = !state;
    if (!state) return;
    box.setAttribute("data-state", state);
    box.appendChild(el("b", { text: file }));
    box.appendChild(el("div", { class: "small", text: text }));
    if (more) box.appendChild(el("div", { class: "small", text: more }));
    if (screen) screen.toast(file + ": " + text);
  }
  /** Ja, ta bort was pressed (docs/REMOTE.md §3.2): the file goes to a trash on the computer, and the page says which.
   *  What the row showed of the file goes with the question: the computer removes that file, not another that has its name by now. */
  function removeFile(place, f, row) {
    if (busy() || !remote) return;
    var name = (remote.pairing && remote.pairing.name) || t("datorn");
    removing = true;
    removingRow = row;
    freeze();
    row.working(true);
    say(place, null);
    via().removeFile({ place: place, name: f.name, size: f.size, modified: f.modified }).then(function (r) {
      // As a device the removal is written in the cloud; the computer moves the file to its Trash when it is on (§10.7).
      if (r.where === "cloud") {
        say(place, "done", f.name, t("Görs när datorn är på"), r.freed === false ? t("Frigörs i molnet när datorn är på") : null);
        return true;
      }
      var text = r.where === "kept" ? N("Flyttad till DAP-Shares egen papperskorg på {name}.") : N("Flyttad till papperskorgen på {name}.");
      var more = [r.where === "kept" && r.folder ? t("Den ligger i mappen {folder} på datorn.", { folder: r.folder }) : "", r.later ? t("Görs i molnet när datorn når det") : ""].filter(Boolean).join(" ");
      say(place, "done", f.name, t(text, { name: name }), more || null);
      return true;
    }, function (e) {
      var code = e && e.code;
      // Refused: the computer says no file was removed. It was not there any more, or not the one the
      // list showed (404), or it is where it was and the computer says why. Unsure: asked, and no
      // answer came, or one that does not say (a fault on the computer after the file had moved, say).
      // Anything else was never asked.
      var text = e && e.status ? N("Datorn kunde inte säga hur det gick. Filen kan vara borta eller ligga kvar: titta i listan.") : N("Datorn svarade inte. Filen kan vara borta eller ligga kvar: titta i listan.");
      say(place, "failed", f.name, code === "refused" ? fileWhy(e) : code === "unsure" ? t(text) : t("Datorn går inte att nå just nu."));
      if (code === "unsure") unsure = true;
      return code === "unsure" || (code === "refused" && e.status === 404);
    }).then(function (changed) {
      var note = $("remoteCarried");
      if (note) note.hidden = true;
      removing = false;
      removingRow = null;
      row.working(false);
      freeze();
      if (changed) loadList(place); // what is there now
      else row.back(); // the computer said the file is where it was, or was never asked: its row is as before the question
    });
  }
  /** One file in a place's list: its name, and what can be done with it. Ta bort asks in the row itself, in place of the buttons, before anything is sent. */
  function fileRow(place, f, max) {
    var when = new Date(f.modified * 1000).toLocaleDateString(LOCALE, { year: "numeric", month: "short", day: "numeric" });
    var over = f.size > core.MAX_FILE;
    var row = {};
    var acts = el("div", { class: "ract" }, [
      over ? null : el("button", { class: "quiet tiny", type: "button", "data-save": f.name, disabled: busy(), text: t("Spara till telefonen"), click: function () { fetchFile(place, f); } }),
      // A file let in on this phone that the computer has not taken yet is not on the computer: nothing to remove there.
      can.remove && !f.waits && place.indexOf("project:") !== 0 ? el("button", { class: "quiet tiny", type: "button", "data-remove": f.name, disabled: busy(), text: t("Ta bort"), click: function () { acts.hidden = true; sure.hidden = false; } }) : null
    ]);
    row.no = el("button", { class: "quiet tiny", type: "button", "data-remove-no": f.name, text: t("Nej"), click: function () { row.back(); } });
    var ask = el("p", { class: "small", text: t("Ta bort {name} från datorn?", { name: f.name }) });
    var answers = el("div", { class: "ract" }, [
      el("button", { class: "danger tiny", type: "button", "data-remove-yes": f.name, disabled: busy(), text: t("Ja, ta bort"), click: function () { removeFile(place, f, row); } }),
      row.no
    ]);
    var sure = el("div", { class: "rsure", hidden: true }, [ask, answers]);
    row.back = function () { sure.hidden = true; acts.hidden = false; };
    // While the press is on its way the row says so, in place of the question and its two answers.
    row.working = function (on) {
      ask.textContent = on ? t("Tar bort {name} …", { name: f.name }) : t("Ta bort {name} från datorn?", { name: f.name });
      answers.hidden = on;
      if (on) sure.setAttribute("data-working", "1"); else sure.removeAttribute("data-working");
    };
    rows[place].push(row);
    return el("div", { class: "rfile" }, [
      el("span", { class: "rfname" }, [el("span", { text: f.name }), el("div", { class: "small", text: kb(f.size) + " · " + when + (over ? " · " + t("större än {max}: kan inte hämtas hit", { max: max }) : "") + (f.waits ? " · " + t("Väntar på datorn") : f.later ? " · " + t("Görs när datorn är på") : "") })]),
      acts,
      sure
    ]);
  }
  /** One place's list, asked for now. With held, the caller has already said that it is being asked for. */
  function loadList(place, held) {
    if (!remote || !core) return Promise.resolve();
    var max = kb(core.MAX_FILE);
    var box = listBoxes[place];
    if (!held) hold(place);
    if (!box.firstChild) box.appendChild(el("div", { class: "empty", text: t("hämtar listan …") }));
    var fill = function (r) {
      fetching[place] -= 1;
      while (box.firstChild) box.removeChild(box.firstChild);
      rows[place] = [];
      if (!r || !Array.isArray(r.files)) {
        unsure = true;
        return void box.appendChild(el("div", { class: "empty", text: t("Listan gick inte att hämta.") }));
      }
      // Files sealed on this phone whose put or head is not in yet (a page closed mid-put): said until they are (§10.7).
      var v = dpage ? dpage.view() : null;
      var sending = v && Array.isArray(v.sealing) ? v.sealing.filter(function (x) { return x.place === place && !r.files.some(function (f) { return f.name === x.name; }); }) : [];
      // A project's card says which project it is: its name as the owner's vault holds it, as text.
      if (r.project && projectTitle && place === projectPlace) projectTitle.textContent = String(r.project.name || r.project.friend_name || t("Projekt"));
      if (!r.files.length && !sending.length) return void box.appendChild(el("div", { class: "empty", text: t("Tomt.") }));
      r.files.forEach(function (f) { box.appendChild(fileRow(place, f, max)); });
      sending.forEach(function (x) {
        box.appendChild(el("div", { class: "rfile", "data-sending": x.name }, [el("span", { class: "rfname" }, [el("span", { text: x.name }), el("div", { class: "small", text: kb(x.size_bytes) + " · " + t("Väntar på att skickas") })])]));
      });
    };
    // (The rows are made as if nothing else were going on; freeze, right after, turns off what cannot be pressed now.)
    return via().transport("GET", "files", { place: place }).then(fill, function () { fill(null); }).then(freeze);
  }
  /** The place that is chosen for a file from the phone, or null when the agent has none. */
  function chosen() {
    return core.PUT_PLACES.filter(function (place) { return can[place] && whereBoxes[place].input.checked; })[0] || null;
  }
  /** The choice of where a file from the phone lands: only the places the agent has. The share folder is chosen at the start. */
  function offer() {
    core.PUT_PLACES.forEach(function (place) {
      whereBoxes[place].label.hidden = !can[place];
      if (!can[place]) whereBoxes[place].input.checked = false;
    });
    var first = core.PUT_PLACES.filter(function (place) { return can[place]; })[0];
    if (first && !chosen()) whereBoxes[first].input.checked = true;
    $("remoteSend").disabled = !first;
    $("remoteNowhere").hidden = !!first;
  }
  /** What the agent has and does, from its state: the screen's own question, answered from memory when it was just asked.
   *  The library is offered, and Ta bort, only to an agent that says itself that it puts files there and removes them
   *  (me.files; remote-core.js, filesOf): an older one would put a file meant for the library in the share folder. */
  function learn() {
    return via().transport("GET", "state", {}).then(function (s) {
      var me = s && s.me;
      if (!me) return;
      can = core.filesOf(me);
    }, function () { /* as it was: the lists say that the computer did not answer */ }).then(offer);
  }
  function loadLists() {
    if (!remote || !core) return;
    var mine = ++loads;
    unsure = false;
    // All of them are from before, from this moment: the last one comes several questions later.
    CARDS.forEach(function (place) { if (core.PLACES.indexOf(place) !== -1) hold(place); });
    if (projectPlace) hold(projectPlace);
    learn().then(function () {
      // A project's own place (docs/AGENTS.md §3.8) first, when that is what was opened, then the cards.
      var places = CARDS.filter(function (place) { return core.PLACES.indexOf(place) !== -1; }).reduce(function (all, place) { all.push(place); return all; }, projectPlace ? [projectPlace] : []);
      return places.reduce(function (before, place) {
        // (A list that filled above the place that was asked for pushed it down: it is brought up again.)
        return before.then(function () { return loadList(place, true).then(bring); });
      }, Promise.resolve());
    }).then(function () { if (mine === loads) shown = null; });
  }
  function buildFiles() {
    var pick = el("input", { type: "file", id: "remotePick", multiple: true, hidden: true });
    pick.addEventListener("change", function () {
      var picked = [].slice.call(pick.files || []);
      var place = chosen(); // where they go is what was chosen when they were picked
      pick.value = "";
      if (!picked.length || !place) return;
      clearJobs();
      picked.forEach(function (f) { waiting.push({ file: f, job: job(f.name), place: place }); });
      sendNext();
    });
    jobsBox = el("div", { class: "rcard", id: "remoteJobs", hidden: true });
    // Where a file from the phone lands: one of two, each with what it means under it.
    var where = function (key, title, text) {
      var input = el("input", { type: "radio", name: "remoteWhere", value: key, checked: key === "share" });
      var label = el("label", { class: "rwhere", "data-where": key }, [input, el("span", {}, [el("b", { text: t(title) }), text])]);
      whereBoxes[key] = { label: label, input: input };
      return label;
    };
    var place = function (key, title, text) {
      rows[key] = [];
      fetching[key] = 0;
      listBoxes[key] = el("div", { id: "remoteList-" + key });
      saidBoxes[key] = el("div", { class: "rsaid", id: "remoteSaid-" + key, hidden: true });
      return el("div", { class: "rcard", "data-place": key }, [el("h3", { text: t(title) }), el("p", { class: "small", text: t(text) }), saidBoxes[key], listBoxes[key]]);
    };
    // Once the owner moves the view, it is theirs: nothing brings a card back into view after that.
    ["touchstart", "wheel"].forEach(function (name) { filesBox.addEventListener(name, function () { shown = null; }, { passive: true }); });
    // The four icons stay in front of this view: a press on one leaves it, and the screen goes where the icon leads.
    document.addEventListener("click", function (e) {
      if (!filesBox.hidden && e.target.closest && e.target.closest("#tabs button")) closeFiles();
    });
    var texts = {
      share: [N("Delningsmappen"), N("Det som ligger i din delningsmapp på datorn.")],
      received: [N("Mottaget"), N("Det du har släppt in på datorn.")],
      library: [N("Biblioteket"), N("Det din AI-agent väljer ur åt dina vänner.")]
    };
    filesBox.appendChild(el("div", { class: "rfiles" }, [
      // The way back is always in sight: its row stays at the top while the cards move under it.
      el("div", { class: "rtop" }, [el("button", { class: "quiet tiny back", type: "button", id: "remoteFilesBack", text: t("Tillbaka"), click: closeFiles })]),
      el("h2", { text: t("Filer på datorn") }),
      jobsBox,
      el("div", { class: "rcard" }, [
        el("h3", { text: t("Skicka en fil till datorn") }),
        el("div", { id: "remoteWhere" }, [
          where("share", N("Till delningsmappen"), el("span", { class: "small", id: "remoteSendText" })),
          where("library", N("Till biblioteket"), el("span", { class: "small", id: "remoteLibraryText", text: t("Din AI-agent väljer ur biblioteket åt dina vänner, och kan dela det den väljer.") }))
        ]),
        el("p", { class: "small", id: "remoteNowhere", hidden: true, text: t("Datorn har varken delningsmapp eller bibliotek att lägga en fil i.") }),
        pick,
        el("button", { type: "button", id: "remoteSend", text: t("Välj filer"), click: function () { pick.click(); } })
      ]),
      (projectBox = el("div", { id: "remoteProject" })),
      el("div", {}, CARDS.map(function (key) { return place(key, texts[key][0], texts[key][1]); })),
      el("div", { class: "rbtns" }, [el("button", { class: "quiet", type: "button", id: "remoteFilesRefresh", text: t("Uppdatera"), click: loadLists })])
    ]));
  }
  /** The files view. With a place (one of the three folders at the top of the screen, window.DAP_FOLDER)
   *  that place's card is brought into view; the row under Dela gives none, and the view starts at its top. */
  function openFiles(place) {
    if (!remote || !core) return;
    if (!filesBox.firstChild) buildFiles();
    var name = (remote.pairing && remote.pairing.name) || t("datorn");
    $("remoteSendText").textContent = ownerOn ? t("Filen hamnar i din delningsmapp i molnet. Högst {max} per fil. Ser dina vänner delningsmappen, så ser de också filen.", { max: kb(core.MAX_FILE) }) : t("Filen hamnar i din delningsmapp på {name}. Högst {max} per fil. Ser dina vänner delningsmappen, så ser de också filen.", { name: name, max: kb(core.MAX_FILE) });
    CARDS.forEach(function (key) { say(key, null); }); // what was said about a file removed the last time the view was open
    // Each time the view is opened the share folder is chosen again (or the first place the computer
    // has): a choice of the library made some other time never decides where a file picked now lands.
    core.PUT_PLACES.forEach(function (key) { whereBoxes[key].input.checked = false; });
    offer();
    filesBox.hidden = false;
    filesBox.scrollTop = 0;
    covered();
    projectCard(typeof place === "string" && /^project:[0-9a-f]{16}$/.test(place) ? place : null);
    shown = typeof place === "string" ? place : null;
    mark(shown);
    bring();
    loadLists();
  }

  /** The card of one project's files (§3.8), made when the screen's tile asks for it and gone when another place is asked for. */
  function projectCard(key) {
    while (projectBox.firstChild) projectBox.removeChild(projectBox.firstChild);
    if (projectPlace) { delete listBoxes[projectPlace]; delete saidBoxes[projectPlace]; delete rows[projectPlace]; delete fetching[projectPlace]; }
    projectPlace = key;
    projectTitle = null;
    if (!key) return;
    rows[key] = [];
    fetching[key] = 0;
    listBoxes[key] = el("div", { id: "remoteList-project" });
    saidBoxes[key] = el("div", { class: "rsaid", id: "remoteSaid-project", hidden: true });
    projectTitle = el("h3", { text: t("Projekt") });
    projectBox.appendChild(el("div", { class: "rcard", "data-place": key }, [projectTitle, el("p", { class: "small", text: t("Din sidas filer i projektet, som molnet har dem. Var och en hämtas när du öppnar den.") }), saidBoxes[key], listBoxes[key]]));
  }

  // ---- what this page adds to the screen itself: a way to the files, and Forget this computer under Settings ----
  function adorn() {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(NS, "path");
    path.setAttribute("d", "M7 3h7l4 4v14H7zM14 3v4h4M12 10v7M9 14l3 3 3-3");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "#39FF14");
    path.setAttribute("stroke-width", "2.2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    // One more row under Dela (docs/SCREEN.md §6), after the screen's own two.
    var rows = $("shareRows");
    if (rows) rows.appendChild(el("button", { class: "rowBtn", type: "button", id: "goFiles", click: openFiles }, [
      el("span", { class: "ricon" }, [svg]),
      el("span", {}, [el("b", { text: t("Filer på datorn") }), el("span", { class: "small", text: t("Spara till telefonen, eller skicka en fil till datorn.") })])
    ]));
    var note = $("remoteNote");
    if (note) {
      var name = function () { return (remote && remote.pairing && remote.pairing.name) || t("datorn"); };
      var holder = el("div", { class: "srow", id: "remoteForget" }, [el("span", { text: t("Den här telefonen") })]);
      // Made when Settings is opened, so that it names the computer the phone is connected to then.
      var made = null;
      var make = function () { if (made) holder.removeChild(made); made = forgetControl(name()); holder.appendChild(made); };
      make();
      note.appendChild(holder);
      document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-go='settings']"); if (b) make(); });
    }
    if (ownerOn) ownerTexts();
  }

  // ---- start: the screen's script, then the modules. A browser too old for the modules is told so. ----
  function stopped(title, text, canReload) {
    show([
      el("h2", { text: t(title), id: "remoteStopped" }),
      p(t(text)),
      canReload ? el("div", { class: "rbtns" }, [el("button", { type: "button", text: t("Ladda om"), click: reload })]) : null
    ]);
  }
  var scr = document.createElement("script");
  scr.src = "screen.js";
  var incomplete = false; // the screen's script did not arrive: nothing is started, and nothing takes the message away
  scr.onerror = function () {
    incomplete = true;
    if (remote) remote.stop();
    stopped(N("Sidan kom inte igång"), N("Sidan kom inte hela vägen fram. Kontrollera att telefonen har internet och ladda om sidan."), true);
  };
  scr.onload = function () {
    screen = window.dapShare || null;
    if (!screen) return scr.onerror();
    adorn();
    if (ownerOn) deviceCover();
    else if (remote && remote.state.phase === "connected") reveal();
  };
  document.body.appendChild(scr);

  var loading;
  try { loading = import("./web/remote-core.js"); } catch (e) { loading = Promise.reject(e); }
  // The page as a device (docs/CLOUD.md §10.1): where the browser cannot load it, the page is a remote only.
  var deviceLoading;
  try { deviceLoading = import("./web/device.js").then(null, function () { return null; }); } catch (e) { deviceLoading = Promise.resolve(null); }
  // The page as the owner with only a phone (docs/CLOUD.md §11), and the cloud service it would ask (web/service.js, stamped at build).
  var ownerLoading;
  try { ownerLoading = Promise.all([import("./web/owner.js"), import("./web/service.js")]).then(function (both) { return { page: both[0], service: both[1] }; }, function () { return null; }); } catch (e) { ownerLoading = Promise.resolve(null); }
  loading = loading.then(function (m) { return Promise.all([deviceLoading, ownerLoading]).then(function (d) { return { core: m, device: d[0], owner: d[1] }; }); });
  /**
   * Where an owner's page asks for its deputy: the service and the relay stamped into web/service.js;
   * a test on this very machine may name its own (window.DAP_OWNER_CONFIG, only from 127.0.0.1 or localhost).
   */
  function ownerConfig(svc) {
    var test = null;
    try { if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && window.DAP_OWNER_CONFIG) test = window.DAP_OWNER_CONFIG; } catch (e) { test = null; }
    if (test) return { service: test.service || null, door: test.door || null, web: test.web || null, dial: test.dial || null };
    if (svc && svc.SERVICE && typeof svc.RELAY === "string" && svc.RELAY) return { service: svc.SERVICE, door: "wss://" + svc.RELAY, web: svc.RELAY };
    return { service: null, door: null, web: null };
  }
  loading.then(function (both) {
    var m = both.core;
    if (incomplete) return;
    // Never inside another site's page. (A policy in a meta tag cannot say this, and GitHub
    // Pages sends no header of ours, so the page looks for itself, before it reads its key.)
    var framed = true;
    try { framed = window.top !== window.self; } catch (e) { framed = true; }
    if (framed) return stopped(N("Sidan kom inte igång"), N("Sidan visas inuti en annan sida, och där används den inte: ett tryck där vore ditt eget tryck på en skärm du inte ser. Öppna dapshare.app/beta/remote direkt."), false);
    if (!window.isSecureContext) return stopped(N("Sidan kom inte igång"), N("Sidan måste öppnas med https. Öppna dapshare.app/beta/remote."), false);
    if (!window.indexedDB || !window.crypto || !window.crypto.subtle || typeof WebSocket !== "function") return stopped(N("Det här behöver en nyare telefon"), N("Sidan använder kryptering som den här telefonens webbläsare inte klarar. Uppdatera telefonens system och försök igen."), false);
    core = m;
    var made = null;
    var dstore = null;
    if (both.device) {
      try { dstore = both.device.openDeviceStore(); } catch (e) { dstore = null; }
    }
    if (both.owner && dstore) {
      try {
        var cfg = ownerConfig(both.owner.service);
        ownerConfigured = !!(cfg.service && cfg.door);
        opage = both.owner.page.createOwnerPage({ store: dstore, config: cfg, limits: window.DAP_DEVICE_LIMITS || null, onChange: onDeviceChange });
      } catch (e) { opage = null; }
    }
    if (both.device && dstore) {
      try {
        dpage = both.device.createDevicePage({ store: dstore, limits: window.DAP_DEVICE_LIMITS || null, onMode: onMode, onChange: onDeviceChange, config: ownerConfigured ? ownerConfig(both.owner && both.owner.service) : null });
        made = dpage;
        devicePage = dpage;
      } catch (e) { dpage = null; }
    }
    var opts = { storage: storage, name: function () { return phoneName; }, onState: function (s) { if (dpage) dpage.onRemoteState(s); onState(s); } };
    if (made) { opts.createIdentity = made.createIdentity; opts.hello = made.hello; }
    remote = core.createRemote(opts);
    if (dpage) dpage.attach(remote);
    window.dapRemote = remote; // for looking at from the console, and for the tests
    window.dapDevice = dpage;
    remote.setActive(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", function () {
      var front = document.visibilityState !== "hidden";
      remote.setActive(front);
      if (dpage) dpage.setActive(front);
      if (front) remote.probe(); // a line that died while the phone slept is found out now
    });
    // A page that is closed or put away (pagehide, as visibilitychange): the device writes what waits for a head now (§10.7).
    window.addEventListener("pagehide", function () { if (dpage) dpage.setActive(false); });
    window.addEventListener("pageshow", function () { if (dpage) dpage.setActive(document.visibilityState !== "hidden"); });
    // The network came back, or changed (Wi-Fi to mobile data): try now, and find out whether the line that was up still is.
    window.addEventListener("online", function () { if (ownerOn) { if (opage) opage.sync(); return; } remote.retryNow(); remote.probe(); });
    // An owner's page (docs/CLOUD.md §11.2) is the owner's at once: no computer is knocked for.
    var asOwner = opage ? opage.start().then(function (o) { return !!o; }, function () { return false; }) : Promise.resolve(false);
    var joining = opage ? opage.joining().then(null, function () { return false; }) : Promise.resolve(false);
    // A take-over the owner said yes to and that was cut after the service made the new address is finished first (§11.8).
    var begun = dpage && opage && typeof dpage.takeOverBegun === "function" ? dpage.takeOverBegun().then(null, function () { return false; }) : Promise.resolve(false);
    Promise.all([asOwner, joining, begun]).then(function (both2) {
      if (!both2[0] && both2[2]) return takeOverGo(null);
      if (!both2[0]) {
        joiningNow = both2[1] === true;
        return remote.start();
      }
      enterOwner(null);
    });
  }, function (e) {
    // A script the browser cannot read (new syntax) or run (something missing) is a phone that is
    // too old; anything else is more likely a page that did not arrive whole.
    var old = e && (e.name === "SyntaxError" || e.name === "ReferenceError");
    if (old) stopped(N("Det här behöver en nyare telefon"), N("Sidan använder kryptering som den här telefonens webbläsare inte klarar. Uppdatera telefonens system och försök igen."), false);
    else stopped(N("Sidan kom inte igång"), N("Kontrollera att telefonen har internet och ladda om sidan. Hjälper inte det behöver sidan en nyare telefon: uppdatera telefonens system."), true);
  });
})();
