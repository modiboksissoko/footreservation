// Lance les six services en parallèle (hors Docker). MongoDB et Redis doivent déjà tourner.
import { spawn } from "node:child_process";

const services = ["utilisateurs", "terrains", "reservations", "paiements", "notifications", "disponibilites"];

for (const nom of services) {
  const enfant = spawn("node", [`services/service-${nom}/index.js`], { stdio: ["ignore", "pipe", "pipe"] });
  const prefixer = (flux) =>
    flux.on("data", (d) => String(d).split("\n").filter(Boolean).forEach((l) => console.log(`${nom.padEnd(14)}| ${l}`)));
  prefixer(enfant.stdout);
  prefixer(enfant.stderr);
  enfant.on("exit", (code) => console.log(`${nom} arrêté (code ${code})`));
}
