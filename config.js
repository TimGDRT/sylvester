// ─────────────────────────────────────────────────────────────
//  Einstellungen für deine Silvester-App
// ─────────────────────────────────────────────────────────────
//  Ohne Supabase-Daten läuft die App im Demo-Modus:
//  Alles wird nur auf dem eigenen Gerät gespeichert.
//
//  Damit alle Gäste gemeinsam planen können, trag hier die
//  Daten aus deinem Supabase-Projekt ein (siehe README.md).
// ─────────────────────────────────────────────────────────────

window.SILVESTER_CONFIG = {
  // z. B. "https://abcdefghijkl.supabase.co"
  supabaseUrl: "https://lrlcyxgspmepkwvypbxn.supabase.co",

  // Der öffentliche "anon" bzw. "publishable" Key (NICHT der service_role/secret Key!)
  supabaseAnonKey: "sb_publishable_INrL2KIOEKVZitGF_96fVg_nGuzc4VJ",

  // Name eurer Party. Wenn du die App nächstes Jahr wieder nutzt,
  // nimm einfach einen neuen Namen, z. B. "silvester-2027".
  partyId: "silvester-2026"
};
