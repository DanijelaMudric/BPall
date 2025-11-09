// Uvoz modula
const functions = require("firebase-functions");
const admin = require("firebase-admin");

// Inicijalizacija admin SDK-a
admin.initializeApp();

// 1. HTTP funkcija – pregled budžeta korisnika
exports.getUserBudget = functions.https.onRequest(async (req, res) => {
  try {
    // Očekujemo id_korisnika kao query parametar (npr. ?id=cz7EgoXss7bcVI638siiKNu4rG93)
    const userId = req.query.id;

    if (!userId) {
      return res.status(400).json({ error: "Nedostaje id_korisnika" });
    }

    // Dohvati korisnika iz baze
    const userSnapshot = await admin.database().ref(`/korisnici/${userId}`).once("value");
    const user = userSnapshot.val();

    if (!user) {
      return res.status(404).json({ error: "Korisnik nije pronađen" });
    }

    // Dohvati sve budžete povezane s tim korisnikom
    const budgetsSnapshot = await admin.database().ref("/budget_korisnika").once("value");
    const budgets = budgetsSnapshot.val() || {};

    // Filtriraj budžete po korisniku
    const userBudgets = Object.entries(budgets).filter(
      ([, b]) => b.id_korisnika === userId
    );

    // Pretvori ih u listu objekata
    const budgetList = userBudgets.map(([id, data]) => ({
      id,
      ...data
    }));

    // Vrati rezultat
    res.json({
      korisnik: `${user.ime} ${user.prezime}`,
      ukupno: user.budget,
      transakcije: budgetList
    });
  } catch (err) {
    console.error("Greška u getUserBudget:", err);
    res.status(500).json({ error: err.message });
  }
});

/*
// 2. Trigger – povećaj štednju kada se doda nova uplata
// (zakomentirano da lokalni node ne ruši pokretanje)
exports.onUplataStednje = functions.database.ref('/uplata_stednje/{uplataId}')
  .onCreate(async (snapshot, context) => {
    const uplata = snapshot.val();
    const { id_stednje, iznos } = uplata;

    const stednjaRef = admin.database().ref(`/stednja/${id_stednje}`);
    const stednjaSnapshot = await stednjaRef.once('value');

    if (!stednjaSnapshot.exists()) {
      console.log("Ne postoji štednja s tim ID-om.");
      return null;
    }

    const stednja = stednjaSnapshot.val();
    const noviIznos = (stednja.iznos || 0) + (iznos || 0);

    await stednjaRef.update({ iznos: noviIznos });
    console.log(`Štednja ${id_stednje} povećana na ${noviIznos} kn.`);
    return null;
  });
*/

//  3. Callable “stored procedure” (placeholder)
exports.customProcedure = functions.https.onCall(async (data, context) => {
  try {
    const userId = data.id;              // ID korisnika
    const filterCategory = data.kategorija || null; // opcionalno filtriranje

    if (!userId) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Nedostaje id korisnika'
      );
    }

    // Dohvat korisnika iz baze
    const userSnapshot = await admin.database().ref(`/korisnici/${userId}`).once("value");
    const user = userSnapshot.val();

    if (!user) {
      throw new functions.https.HttpsError(
        'not-found',
        'Korisnik nije pronađen'
      );
    }

    // Dohvat svih transakcija korisnika
    const budgetsSnapshot = await admin.database().ref("/budget_korisnika").once("value");
    const budgets = budgetsSnapshot.val() || {};

    let userBudgets = Object.entries(budgets)
      .filter(([_, b]) => b.id_korisnika === userId)
      .map(([id, data]) => ({ id, ...data }));

    // Filtriranje po kategoriji ako je zadana
    if (filterCategory) {
      userBudgets = userBudgets.filter(b => b.kategorija === filterCategory);
    }

    // Vraćanje rezultata
    return {
      korisnik: `${user.ime} ${user.prezime}`,
      ukupno: user.budget,
      transakcije: userBudgets
    };

  } catch (err) {
    // Vraćanje greške frontend-u
    throw new functions.https.HttpsError('unknown', err.message);
  }
});

