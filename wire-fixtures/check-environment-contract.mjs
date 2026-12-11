// SPDX-License-Identifier: Apache-2.0
//
// The environment-contract document (ENVIRONMENT_CONTRACT_WIRE.md): its text, its
// registry, its schema and its two vector families, checked against each other,
// and the vectors run through a reference reader that takes its member tables
// and its vocabularies from the text itself.
//
// Imported by check-cross-artefact.mjs, which runs it as part of the agreement
// step, so the gate needs no new entry point. Four questions:
//
//   1. Do the renderings agree? The status table, the registry and the
//      manifest on version and status; section E9.1, the registry and the
//      vectors on refusal classes; every "Vocabulary:" table, the registry and
//      the schema on tokens; every "Members:" table and the schema on members.
//   2. Does the corpus mean what it says? Every accept vector reads cleanly
//      under the reference reader, and every reject vector is refused for
//      exactly the class it names, with a cited profile file resolved and its
//      digest recomputed rather than read.
//   3. Does the family name no evaluator? The document, the schema, the
//      registry and every vector of the family are scanned for a registered
//      profile's name, a registered profile's token, and the names a
//      registered profile's publication home carries. Each banned set is
//      derived from the manifest, the registries and the corpus, never listed.
//   4. Can question 3 fail? The scan is run against perturbed copies held in
//      memory and is required to find something in each. The committed tree is
//      never touched.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";

export const PROFILE = "environment-contract";
const DOC = "ENVIRONMENT_CONTRACT_WIRE.md";
const FAMILIES_PREFIX = "environment-contract-";

// ── reading the text ────────────────────────────────────────────────────

const sectionOf = (doc, heading) => {
  const start = doc.indexOf(heading);
  if (start < 0) return null;
  const rest = doc.slice(start + heading.length);
  const next = rest.search(/\n#{2,4} /);
  return next < 0 ? rest : rest.slice(0, next);
};
const rowsOf = (section) =>
  [...section.matchAll(/^\|\s*`([^`]+)`\s*\|(.*)\|\s*$/gm)].map((m) => [m[1], ...m[2].split("|").map((c) => c.trim())]);
const headed = (doc, word) => [...doc.matchAll(new RegExp("^#### " + word + ": `([A-Za-z]+)`", "gm"))].map((m) => m[1]);

/** Every "Vocabulary:" table of the text, as token sets. */
export const vocabulariesOf = (doc) =>
  Object.fromEntries(headed(doc, "Vocabulary").map((n) => [n, rowsOf(sectionOf(doc, "#### Vocabulary: `" + n + "`")).map((r) => r[0])]));

/** Every "Members:" table of the text, as [member, type, required] lists. */
export const membersOf = (doc) =>
  Object.fromEntries(
    headed(doc, "Members").map((n) => {
      const rows = rowsOf(sectionOf(doc, "#### Members: `" + n + "`"));
      return [
        n,
        rows.map(([member, type, third]) => {
          const t = type.startsWith("array of objects") ? "array:object" : type.startsWith("array") ? "array:string" : type;
          return [member, t, third === "REQUIRED"];
        }),
      ];
    }),
  );

// ── the reference reader ────────────────────────────────────────────────
//
// It reads one document and either returns it or names the class it is
// refused under. It is deliberately a reading of the TEXT: the member tables
// and the vocabularies are parsed out of the document, so a member added to a
// table without the reader learning it, or a token added to a vocabulary, is
// reached by every vector at once rather than by whichever vector a person
// remembered to write.

class Refusal extends Error {
  constructor(cls, where) {
    super(`${cls} at ${where}`);
    this.cls = cls;
  }
}
const refuse = (cls, where) => {
  throw new Refusal(cls, where);
};

const typeOf = (v) =>
  v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v === "number" ? "number" : typeof v;
const isObj = (v) => typeOf(v) === "object";

// The one draft this reader implements. A document at any other version,
// the earlier draft 0.1 included, is refused (section E2.1).
export const SUPPORTED_FORMAT = "0.2";

export function makeReader(doc) {
  const vocab = vocabulariesOf(doc);
  const tables = membersOf(doc);

  const shape = (obj, table, where, skip = []) => {
    if (!isObj(obj)) refuse("member-type-invalid", where);
    for (const [m, , req] of tables[table]) if (req && !(m in obj)) refuse("member-absent", `${where}.${m}`);
    for (const [m, t] of tables[table]) {
      if (!(m in obj) || skip.includes(m)) continue;
      const v = obj[m];
      if (t.startsWith("array:")) {
        if (typeOf(v) !== "array") refuse("member-type-invalid", `${where}.${m}`);
        const item = t.slice(6);
        for (const x of v) if (typeOf(x) !== item) refuse("member-type-invalid", `${where}.${m}[]`);
      } else if (typeOf(v) !== t) refuse("member-type-invalid", `${where}.${m}`);
    }
  };
  const tok = (v, name, where) => {
    if (v !== undefined && !vocab[name].includes(v)) refuse("vocabulary-token-unknown", where);
  };
  const nonEmpty = (v, where) => {
    if (v !== undefined && v.length === 0) refuse("member-value-invalid", where);
  };

  /** A template's references, or a refusal under `cls` when it is malformed. */
  const template = (s, cls, where) => {
    const refs = [];
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "{" && s[i + 1] === "{") i++;
      else if (c === "}" && s[i + 1] === "}") i++;
      else if (c === "}") refuse(cls, where);
      else if (c === "{") {
        const end = s.indexOf("}", i);
        const name = end < 0 ? "" : s.slice(i + 1, end);
        if (end < 0 || !name || name.includes("{")) refuse(cls, where);
        refs.push(name);
        i = end;
      }
    }
    return refs;
  };

  // An approximation of RFC 9485 sufficient for the corpus: it compiles under
  // Unicode semantics, and the constructs I-Regexp leaves out are refused.
  const iRegexp = (p, where) => {
    if (/\(\?|\\[1-9bBdDwWsSk]|[$^]/.test(p)) refuse("rule-invalid", where);
    try {
      new RegExp(`^(?:${p})$`, "u");
    } catch {
      refuse("rule-invalid", where);
    }
  };

  return read;

  function read(bytes, opts = {}) {
    let doc0;
    try {
      doc0 = JSON.parse(bytes.toString("utf8"));
    } catch {
      return { ok: false, cls: "document-malformed", where: "$" };
    }
    if (!isObj(doc0)) return { ok: false, cls: "document-malformed", where: "$" };
    try {
      readWhole(doc0, opts);
      return { ok: true, doc: doc0 };
    } catch (e) {
      if (e instanceof Refusal) return { ok: false, cls: e.cls, where: e.message };
      throw e;
    }
  }

  function readWhole(d, opts) {
    if (!("kind" in d)) refuse("member-absent", "$.kind");
    if (typeof d.kind !== "string") refuse("member-type-invalid", "$.kind");
    const isContract = d.kind === "environmentContract";
    if (!isContract && d.kind !== "environmentProfile") refuse("document-kind-invalid", "$.kind");
    if (opts.expectKind && d.kind !== opts.expectKind) refuse("document-kind-invalid", "$.kind");
    shape(d, isContract ? "contract" : "profileData", "$");
    if (!/^[0-9]+\.[0-9]+$/.test(d.formatVersion)) refuse("member-value-invalid", "$.formatVersion");
    if (d.formatVersion !== SUPPORTED_FORMAT) refuse("format-version-unsupported", "$.formatVersion");

    const ids = new Map(); // id -> { kind, sub, secret }
    const refs = []; // { from, to, kinds, edge, where }
    const conditioned = []; // { to, where }: settings a condition names, which must not be secrets
    const addId = (id, kind, where, sub, secret = false) => {
      if (typeof id !== "string" || !id.length) refuse("member-value-invalid", where);
      if (ids.has(id)) refuse("id-duplicate", where);
      ids.set(id, { kind, sub, secret });
    };
    const ref = (from, to, kinds, edge, where) => refs.push({ from, to, kinds, edge, where });

    // Postures: in a contract they must be ones the contract states; in
    // profile data, which states none, they must be posture tokens.
    let stated = null;
    if (isContract) {
      nonEmpty(d.postures, "$.postures");
      for (const p of d.postures) tok(p, "posture", "$.postures[]");
      if (new Set(d.postures).size !== d.postures.length) refuse("member-value-invalid", "$.postures");
      stated = new Set(d.postures);
    }
    const posture = (p, where) => {
      if (stated) {
        if (!stated.has(p)) refuse("reference-unresolved", where);
      } else tok(p, "posture", where);
    };
    const postures = (list, where) => {
      if (list === undefined) return;
      nonEmpty(list, where);
      if (new Set(list).size !== list.length) refuse("member-value-invalid", where);
      for (const p of list) posture(p, where);
    };
    const when = (o, where) => {
      if (!("when" in o)) return;
      if (isContract) refuse("member-unexpected", `${where}.when`);
      if (typeOf(o.when) !== "array") refuse("member-type-invalid", `${where}.when`);
      nonEmpty(o.when, `${where}.when`);
      for (const s of o.when) if (typeof s !== "string" || !s.length) refuse("member-value-invalid", `${where}.when[]`);
    };
    const dependsOn = (owner, list, where) => {
      for (const to of list ?? []) ref(owner, to, null, true, where);
    };

    // A template's references and a condition's setting name a setting the
    // document declares BY NAME; one that carries namedBy has no name here
    // to expand or compare (section E3.3, E10.5).
    const NAMED_IN_TEXT = ["setting:declared"];

    // Section E4.8: one setting's name and the values that make it hold. The
    // setting is a dependency of the entry carrying the condition, so a loop
    // through conditions is a dependency cycle.
    const condition = (c, owner, where) => {
      shape(c, "condition", where);
      nonEmpty(c.values, `${where}.values`);
      if (new Set(c.values).size !== c.values.length) refuse("member-value-invalid", `${where}.values`);
      ref(owner, c.setting, NAMED_IN_TEXT, true, `${where}.setting`);
      conditioned.push({ to: c.setting, where });
    };
    const carriedBy = (list, where) => {
      if (list === undefined) return;
      nonEmpty(list, where);
      for (const n of list) ref(null, n, ["setting"], false, where);
    };

    const rule = (r, owner, where) => {
      const forms = ["pattern", "equals", "check"].filter((f) => f in r);
      if (forms.length !== 1) refuse("rule-invalid", where);
      shape(r, "rule", where);
      if (r.pattern !== undefined) iRegexp(r.pattern, `${where}.pattern`);
      if (r.equals !== undefined) for (const n of template(r.equals, "rule-invalid", `${where}.equals`)) ref(owner, n, NAMED_IN_TEXT, true, where);
      if (r.check !== undefined) ref(owner, r.check, ["check"], false, where);
    };

    const setting = (s, where) => {
      shape(s, "setting", where);
      if ("namedBy" in s) {
        if (isContract) refuse("member-unexpected", `${where}.namedBy`);
        if (typeof s.namedBy !== "string") refuse("member-type-invalid", `${where}.namedBy`);
        if (!s.namedBy.length) refuse("member-value-invalid", `${where}.namedBy`);
      }
      addId(s.name, "setting", `${where}.name`, "namedBy" in s ? "named" : "declared", s.secret !== undefined);
      const owner = s.name;
      for (const [m, v] of [["scope", "scope"], ["provenance", "provenance"], ["actor", "actor"], ["lifetime", "lifetime"], ["takesEffect", "takesEffect"]]) {
        tok(s[m], v, `${where}.${m}`);
      }
      if (s.secret !== undefined) {
        shape(s.secret, "secret", `${where}.secret`);
        for (const n of template(s.secret.slot, "member-value-invalid", `${where}.secret.slot`)) ref(owner, n, NAMED_IN_TEXT, true, where);
        const constantSomewhere =
          s.provenance === "constant" || Object.values(s.byPosture ?? {}).some((v) => isObj(v) && v.provenance === "constant");
        const valueSomewhere = Object.values(s.byPosture ?? {}).some((v) => isObj(v) && "value" in v);
        if ("value" in s || constantSomewhere || valueSomewhere) refuse("secret-value-present", where);
      }
      if ("value" in s && s.provenance !== "constant") refuse("member-unexpected", `${where}.value`);
      if (s.provenance === "constant" && !("value" in s)) refuse("member-absent", `${where}.value`);
      if (s.provenance === "generated" && s.secret === undefined) refuse("member-absent", `${where}.secret`);
      if (s.provenance === "derived" && s.rule?.equals === undefined) refuse("rule-invalid", `${where}.rule`);
      if ("whenUnset" in s && s.required !== false) refuse("member-unexpected", `${where}.whenUnset`);
      if ("requiredWhen" in s && s.required !== false) refuse("member-unexpected", `${where}.requiredWhen`);
      if (s.requiredWhen !== undefined) condition(s.requiredWhen, owner, `${where}.requiredWhen`);
      if (s.lifetime === "expiring" && !("expiryCheck" in s)) refuse("member-absent", `${where}.expiryCheck`);
      if ("expiryCheck" in s && s.lifetime !== "expiring") refuse("member-unexpected", `${where}.expiryCheck`);
      if (s.takesEffect === "refresh" && !("refreshStep" in s)) refuse("member-absent", `${where}.refreshStep`);
      if ("refreshStep" in s && s.takesEffect !== "refresh") refuse("member-unexpected", `${where}.refreshStep`);
      if (s.expiryCheck !== undefined) ref(owner, s.expiryCheck, ["check"], false, where);
      if (s.refreshStep !== undefined) ref(owner, s.refreshStep, ["step"], false, where);
      if (s.rule !== undefined) rule(s.rule, owner, `${where}.rule`);
      dependsOn(owner, s.dependsOn, `${where}.dependsOn`);
      for (const [p, v] of Object.entries(s.byPosture ?? {})) {
        const at = `${where}.byPosture.${p}`;
        posture(p, at);
        shape(v, "postureVariant", at);
        if ("absent" in v && v.absent !== true) refuse("member-value-invalid", `${at}.absent`);
        if (v.absent === true && Object.keys(v).length > 1) refuse("member-unexpected", at);
        tok(v.provenance, "provenance", `${at}.provenance`);
        tok(v.actor, "actor", `${at}.actor`);
        if (v.rule !== undefined) rule(v.rule, owner, `${at}.rule`);
      }
      when(s, where);
    };

    const exits = (list, where) => {
      list.forEach((x, i) => {
        shape(x, "exit", `${where}[${i}]`);
        tok(x.means, "exitMeaning", `${where}[${i}].means`);
      });
      const codes = list.map((x) => x.code);
      if (!codes.includes(0) || new Set(codes).size !== codes.length || codes.some((c) => c < 0 || c > 255)) {
        refuse("check-exits-invalid", where);
      }
    };
    const argv = (o, where) => {
      const a = o.args;
      if (!Array.isArray(a) || !a.length || a.some((x) => typeof x !== "string")) refuse("check-command-invalid", `${where}.args`);
    };
    const check = (c, where) => {
      if (isObj(c) && "args" in c) argv(c, where);
      shape(c, "check", where, ["args"]);
      addId(c.id, "check", `${where}.id`);
      tok(c.needs, "needs", `${where}.needs`);
      shape(c.prints, "prints", `${where}.prints`);
      tok(c.prints.format, "printFormat", `${where}.prints.format`);
      tok(c.prints.start, "documentStart", `${where}.prints.start`);
      if ("start" in c.prints && c.prints.format !== "json") refuse("member-unexpected", `${where}.prints.start`);
      exits(c.exits, `${where}.exits`);
      postures(c.postures, `${where}.postures`);
    };
    const emitter = (e, where) => {
      if (isObj(e) && "args" in e) argv(e, where);
      shape(e, "emitter", where, ["args"]);
      addId(e.id, "emitter", `${where}.id`);
      exits(e.exits, `${where}.exits`);
    };
    const step = (s, where) => {
      shape(s, "step", where);
      addId(s.id, "step", `${where}.id`);
      tok(s.actor, "actor", `${where}.actor`);
      tok(s.stage, "stage", `${where}.stage`);
      postures(s.postures, `${where}.postures`);
      dependsOn(s.id, s.dependsOn, `${where}.dependsOn`);
      const p = s.postcondition;
      const at = `${where}.postcondition`;
      if (!isObj(p)) refuse("member-type-invalid", at);
      const forms = ["check", "set", "exists"].filter((f) => f in p);
      if (forms.length !== 1 || ("wait" in p && !("check" in p))) refuse("postcondition-invalid", at);
      shape(p, "postcondition", at);
      if (p.wait !== undefined && p.wait < 1) refuse("member-value-invalid", `${at}.wait`);
      nonEmpty(p.set, `${at}.set`);
      nonEmpty(p.exists, `${at}.exists`);
      if (p.check !== undefined) ref(s.id, p.check, ["check"], false, at);
      for (const n of p.set ?? []) ref(s.id, n, ["setting"], false, at);
      for (const n of p.exists ?? []) ref(s.id, n, ["dependency", "object", "identity", "group", "grant"], false, at);
      when(s, where);
    };

    (d.settings ?? []).forEach((s, i) => setting(s, `$.settings[${i}]`));
    (d.checks ?? []).forEach((c, i) => check(c, `$.checks[${i}]`));
    if (d.startRefusals !== undefined) {
      // Section E7.4: the codes a refused start exits with, once for the entry point.
      d.startRefusals.forEach((x, i) => shape(x, "startRefusal", `$.startRefusals[${i}]`));
      const codes = d.startRefusals.map((x) => x.code);
      if (new Set(codes).size !== codes.length || codes.some((c) => c < 1 || c > 255)) refuse("check-exits-invalid", "$.startRefusals");
    }
    (d.emitters ?? []).forEach((e, i) => emitter(e, `$.emitters[${i}]`));
    (d.steps ?? []).forEach((s, i) => step(s, `$.steps[${i}]`));

    if (isContract) {
      const dm = d.demand;
      shape(dm, "demand", "$.demand");
      dm.dependencies.forEach((x, i) => {
        const at = `$.demand.dependencies[${i}]`;
        shape(x, "dependency", at);
        addId(x.id, "dependency", `${at}.id`);
        tok(x.kind, "dependencyKind", `${at}.kind`);
        tok(x.reach, "reach", `${at}.reach`);
        tok(x.actor, "actor", `${at}.actor`);
        postures(x.postures, `${at}.postures`);
        dependsOn(x.id, x.dependsOn, `${at}.dependsOn`);
        if (x.appliesWhen !== undefined) condition(x.appliesWhen, x.id, `${at}.appliesWhen`);
        carriedBy(x.carriedBy, `${at}.carriedBy`);
        (x.objects ?? []).forEach((o, j) => {
          const ot = `${at}.objects[${j}]`;
          shape(o, "object", ot);
          addId(o.id, "object", `${ot}.id`, o.kind);
          tok(o.kind, "objectKind", `${ot}.kind`);
          tok(o.actor, "actor", `${ot}.actor`);
          tok(o.lifetime, "lifetime", `${ot}.lifetime`);
          for (const n of template(o.name, "member-value-invalid", `${ot}.name`)) ref(o.id, n, NAMED_IN_TEXT, true, ot);
          ref(o.id, x.id, ["dependency"], true, ot);
        });
      });
      (dm.identities ?? []).forEach((x, i) => {
        const at = `$.demand.identities[${i}]`;
        shape(x, "identity", at);
        addId(x.id, "identity", `${at}.id`);
        tok(x.actor, "actor", `${at}.actor`);
        postures(x.postures, `${at}.postures`);
        if (x.audience !== undefined) for (const n of template(x.audience, "member-value-invalid", `${at}.audience`)) ref(x.id, n, NAMED_IN_TEXT, true, at);
        (x.redirects ?? []).forEach((r, j) => {
          shape(r, "redirect", `${at}.redirects[${j}]`);
          tok(r.flow, "flow", `${at}.redirects[${j}].flow`);
          for (const n of template(r.uri, "member-value-invalid", `${at}.redirects[${j}].uri`)) ref(x.id, n, NAMED_IN_TEXT, true, at);
        });
        (x.groups ?? []).forEach((g, j) => {
          shape(g, "group", `${at}.groups[${j}]`);
          addId(g.id, "group", `${at}.groups[${j}].id`);
          ref(g.id, x.id, ["identity"], true, at);
        });
        (x.requirements ?? []).forEach((r, j) => shape(r, "requirement", `${at}.requirements[${j}]`));
      });
      (dm.grants ?? []).forEach((g, i) => {
        const at = `$.demand.grants[${i}]`;
        shape(g, "grant", at);
        addId(g.id, "grant", `${at}.id`);
        tok(g.actor, "actor", `${at}.actor`);
        nonEmpty(g.permissions, `${at}.permissions`);
        postures(g.postures, `${at}.postures`);
        dependsOn(g.id, g.dependsOn, `${at}.dependsOn`);
        if (g.principal !== "application" && g.principal !== "operator") ref(g.id, g.principal, ["object:principal", "identity", "group"], true, `${at}.principal`);
        ref(g.id, g.resource, ["dependency", "object"], true, `${at}.resource`);
      });
      if (dm.runtime !== undefined) {
        shape(dm.runtime, "runtime", "$.demand.runtime");
        tok(dm.runtime.packaging, "packaging", "$.demand.runtime.packaging");
        if (dm.runtime.health !== undefined) ref(null, dm.runtime.health, ["check"], false, "$.demand.runtime.health");
      }
    } else {
      d.demands.forEach((x, i) => {
        const at = `$.demands[${i}]`;
        shape(x, "profileDemand", at);
        nonEmpty(x.when, `${at}.when`);
        tok(x.kind, "dependencyKind", `${at}.kind`);
        if (x.appliesWhen !== undefined) condition(x.appliesWhen, null, `${at}.appliesWhen`);
        carriedBy(x.carriedBy, `${at}.carriedBy`);
      });
      if (!d.profile.length) refuse("member-value-invalid", "$.profile");
    }

    // References, then the order they make.
    for (const r of refs) {
      const target = ids.get(r.to);
      const fits =
        target &&
        (r.kinds === null || r.kinds.includes(target.kind) || r.kinds.includes(`${target.kind}:${target.sub}`));
      if (!fits) refuse("reference-unresolved", r.where);
    }
    // A condition over a secret would put the secret's candidate values in the
    // document and need its value read to judge (section E4.3).
    for (const c of conditioned) if (ids.get(c.to)?.secret) refuse("secret-value-present", c.where);
    const edges = new Map();
    for (const r of refs) if (r.edge && r.from !== null) (edges.get(r.from) ?? edges.set(r.from, []).get(r.from)).push(r.to);
    const state = new Map();
    const visit = (n) => {
      if (state.get(n) === 1) refuse("dependency-cycle", n);
      if (state.get(n) === 2) return;
      state.set(n, 1);
      for (const m of edges.get(n) ?? []) visit(m);
      state.set(n, 2);
    };
    for (const n of edges.keys()) visit(n);

    // Cited profile data (section E10.4).
    if (isContract && d.profile !== undefined) {
      const c = d.profile;
      shape(c, "profileCitation", "$.profile");
      if (!c.file.length || /^([/\\]|[A-Za-z]:)/.test(c.file) || c.file.includes("\\")) refuse("member-value-invalid", "$.profile.file");
      if (!/^[0-9a-f]{64}$/.test(c.sha256)) refuse("member-value-invalid", "$.profile.sha256");
      let bytes;
      try {
        bytes = opts.resolve(c.file);
      } catch {
        refuse("profile-citation-mismatch", "$.profile.file");
      }
      if (createHash("sha256").update(bytes).digest("hex") !== c.sha256) refuse("profile-citation-mismatch", "$.profile.sha256");
      const data = read(bytes, { expectKind: "environmentProfile" });
      if (!data.ok) refuse(data.cls, `cited profile data: ${data.where}`);
      if (data.doc.profile !== c.id || data.doc.profileVersion !== c.version) refuse("profile-citation-mismatch", "$.profile");
      for (const key of ["checks", "emitters"]) {
        const theirs = new Map((data.doc[key] ?? []).map((x) => [x.id, x]));
        for (const mine of d[key] ?? []) {
          if (theirs.has(mine.id) && canonical(theirs.get(mine.id)) !== canonical(mine)) refuse("profile-citation-mismatch", `$.${key}.${mine.id}`);
        }
      }
    }
  }
}

const canonical = (v) =>
  Array.isArray(v)
    ? `[${v.map(canonical).join(",")}]`
    : v && typeof v === "object"
      ? `{${Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
          .join(",")}}`
      : JSON.stringify(v);

// ── the evaluator-name scan ─────────────────────────────────────────────

/**
 * What the family must not carry, derived: every registered profile's name
 * but this one's; every token a registry published here registers; every
 * token the corpus's compositions put in a slot core section 8.2 marks as a
 * profile token; and the words of each registered profile home's location.
 */
export function bannedOf({ core, manifest, readRepo, readFixture }) {
  const names = new Set(
    [
      ...Object.keys(manifest.profiles ?? {}),
      ...Object.keys(manifest.profileKinds ?? {}),
      ...Object.keys(manifest.profileVersions ?? {}),
      ...Object.keys(manifest.profileHomes ?? {}),
      ...Object.keys(manifest.documentProfiles ?? {}),
    ].filter((p) => p !== "core" && p !== PROFILE),
  );

  const tokens = new Set();
  for (const [p, path] of Object.entries(manifest.profileRegistries ?? {})) {
    if (p === PROFILE) continue;
    const reg = JSON.parse(readRepo(path.replace(/^\.\.\//, "")));
    for (const slot of Object.values(reg.tokens ?? {})) for (const t of slot.tokens ?? []) tokens.add(t);
    for (const t of [...(reg.nodeKinds ?? []), ...(reg.handlerKinds ?? [])]) tokens.add(t);
  }
  const s82 = (sectionOf(core, "### §8.2 Token vocabularies") ?? "").split("\n- ")[0];
  const slots = [...s82.matchAll(/`([a-zA-Z]+)\.([a-zA-Z]+)`/g)].map((m) => [m[1], m[2]]);
  const collect = (n) => {
    if (Array.isArray(n)) return n.forEach(collect);
    if (!n || typeof n !== "object") return;
    for (const [kind, member] of slots) {
      if (n.kind !== kind || !(member in n)) continue;
      for (const v of [n[member]].flat()) if (typeof v === "string" && v) tokens.add(v);
    }
    Object.values(n).forEach(collect);
  };
  for (const v of manifest.vectors ?? []) {
    if (v.kind === "reject" || v.family.startsWith(FAMILIES_PREFIX)) continue;
    try {
      collect(JSON.parse(readFixture(v.file)));
    } catch {
      /* a malformed or unreadable vector is check-manifest's to report */
    }
  }

  const stop = new Set(["https", "http", "github", "tree", "main", "spec", "com", "www", "blob"]);
  const words = new Set();
  for (const h of Object.values(manifest.profileHomes ?? {})) {
    let url;
    try {
      url = new URL(h.url);
    } catch {
      continue;
    }
    for (const seg of url.pathname.split("/").slice(1, 3)) {
      for (const w of seg.toLowerCase().split(/[^a-z0-9]+/)) if (w.length >= 4 && !stop.has(w)) words.add(w);
    }
  }
  return { names, tokens, words };
}

/** What a text carries of the banned sets. JSON texts are scanned by value; prose by code span. */
export function scan(text, banned, isJson) {
  const found = [];
  const lower = text.toLowerCase();
  for (const n of banned.names) if (lower.includes(n.toLowerCase())) found.push(`registered profile name "${n}"`);
  for (const w of banned.words) if (new RegExp(`\\b${w}\\b`, "i").test(text)) found.push(`evaluator name "${w}"`);
  const values = [];
  if (isJson) {
    const walk = (n) => {
      if (typeof n === "string") values.push(n);
      else if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === "object") Object.values(n).forEach(walk);
    };
    try {
      walk(JSON.parse(text));
    } catch {
      values.push(...[...text.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]));
    }
  } else values.push(...[...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]));
  for (const v of values) if (banned.tokens.has(v)) found.push(`registered profile token "${v}"`);
  return found;
}

// ── the checks ──────────────────────────────────────────────────────────

export function checkEnvironmentContract({ repo, here, core, manifest }) {
  const failures = [];
  const fail = (m) => failures.push(m);
  const readRepo = (rel) => readFileSync(join(repo, rel), "utf8").replace(/\r\n/g, "\n");
  const readFixture = (rel) => readFileSync(join(here, rel), "utf8");

  const doc = readRepo(DOC);
  const registry = JSON.parse(readRepo((manifest.profileRegistries ?? {})[PROFILE]?.replace(/^\.\.\//, "") ?? "profiles/environment-contract/registry.json"));
  const schemaPath = (manifest.schemas ?? {})[PROFILE];
  if (!schemaPath) fail(`the manifest names no schema for "${PROFILE}"`);
  const schema = JSON.parse(readRepo((schemaPath ?? "../schemas/v1/environment-contract.schema.json").replace(/^\.\.\//, "")));
  const families = new Set((manifest.documentProfiles ?? {})[PROFILE] ?? []);
  if (!families.size) fail(`the manifest scopes no family to the document profile "${PROFILE}"`);
  const vectors = (manifest.vectors ?? []).filter((v) => families.has(v.family));

  // 1. Version and status, in every rendering.
  const row = (label) => doc.match(new RegExp("^\\|\\s*" + label + "\\s*\\|\\s*([^|]+?)\\s*\\|", "m"))?.[1]?.replace(/`/g, "");
  if (row("Profile") !== PROFILE) fail(`${DOC}: the status table names profile ${row("Profile")}, not ${PROFILE}`);
  const version = row("Profile version");
  if (!version || version !== registry.profileVersion || version !== (manifest.profileVersions ?? {})[PROFILE]) {
    fail(`environment-contract profile version: ${version} (document), ${registry.profileVersion} (registry), ${(manifest.profileVersions ?? {})[PROFILE]} (manifest)`);
  }
  if (row("Contract format version") !== SUPPORTED_FORMAT) fail(`${DOC}: the status table states format ${row("Contract format version")}, the reference reader implements ${SUPPORTED_FORMAT}`);
  const draft = row("Status") === "Draft";
  if (draft !== (registry.status === "draft")) fail(`environment-contract status: the document says ${row("Status")}, the registry says ${registry.status}`);
  if (draft && !/^\*\*DRAFT/m.test(doc)) fail(`${DOC} is a draft in its status table and does not say so at its head (section E2)`);
  if (!/^\*\*What promotes it/m.test(sectionOf(doc, "## §E2.") ?? "")) fail(`${DOC}: section E2 does not state what promotes the draft`);

  // 2. Refusal classes: the text, the registry, the vectors.
  const classes = new Set(rowsOf(sectionOf(doc, "### §E9.1 Reader classes") ?? "").map((r) => r[0]));
  if (!classes.size) fail("no refusal classes could be read out of section E9.1; the table shape changed and this check went blind");
  const regClasses = new Set(registry.refusalClasses ?? []);
  for (const c of classes) if (!regClasses.has(c)) fail(`refusal class "${c}": section E9.1 states it, the registry does not`);
  for (const c of regClasses) if (!classes.has(c)) fail(`refusal class "${c}": the registry lists it, section E9.1 does not`);
  const rejected = new Set(vectors.filter((v) => v.kind === "reject").map((v) => v.reject));
  for (const c of classes) if (!rejected.has(c)) fail(`refusal class "${c}" is stated and no ${PROFILE} reject vector carries it`);
  for (const c of rejected) if (!classes.has(c)) fail(`a ${PROFILE} reject vector refuses under "${c}", which section E9.1 does not state`);

  // 3. Vocabularies: the text, the registry, the schema.
  const vocab = vocabulariesOf(doc);
  if (!Object.keys(vocab).length) fail("no vocabularies could be read out of the document; the heading shape changed and this check went blind");
  const regVocab = registry.vocabularies ?? {};
  for (const name of new Set([...Object.keys(vocab), ...Object.keys(regVocab)])) {
    const inText = new Set(vocab[name] ?? []);
    for (const [where, list] of [["the registry", regVocab[name]], ["the schema", schema.$defs?.[name]?.enum]]) {
      const other = new Set(list ?? []);
      if (!list) fail(`vocabulary "${name}": ${where} carries none`);
      for (const t of inText) if (!other.has(t)) fail(`vocabulary "${name}": the document registers "${t}", ${where} does not`);
      for (const t of other) if (!inText.has(t)) fail(`vocabulary "${name}": ${where} carries "${t}", which the document does not`);
    }
  }
  const kinds = new Set(registry.documentKinds ?? []);
  for (const k of ["environmentContract", "environmentProfile"]) if (!kinds.has(k)) fail(`the registry's documentKinds omits ${k}`);

  // 4. Members: the text and the schema, name for name and presence for presence.
  const tables = membersOf(doc);
  if (!Object.keys(tables).length) fail("no member tables could be read out of the document; the heading shape changed and this check went blind");
  for (const [name, rows] of Object.entries(tables)) {
    const def = schema.$defs?.[name];
    if (!def?.properties) {
      fail(`members "${name}": the schema carries no definition with properties`);
      continue;
    }
    const inText = new Set(rows.map((r) => r[0]));
    const inSchema = new Set(Object.keys(def.properties));
    for (const m of inText) if (!inSchema.has(m)) fail(`members "${name}": the document specifies "${m}", the schema does not`);
    for (const m of inSchema) if (!inText.has(m)) fail(`members "${name}": the schema carries "${m}", which the document does not specify`);
    const req = new Set(rows.filter((r) => r[2]).map((r) => r[0]));
    const schemaReq = new Set(def.required ?? []);
    for (const m of req) if (!schemaReq.has(m)) fail(`members "${name}": "${m}" is REQUIRED in the document and not in the schema`);
    for (const m of schemaReq) if (!req.has(m)) fail(`members "${name}": the schema requires "${m}", which the document does not`);
  }

  // 5. The corpus, through the reference reader.
  const read = makeReader(doc);
  let minimal = 0;
  for (const v of vectors) {
    if (v.profile !== PROFILE) fail(`${v.id}: scoped to profile ${v.profile}, not ${PROFILE}`);
    if (v.home !== "core") fail(`${v.id}: homed with ${v.home}; this document's vectors are published here`);
    let bytes;
    try {
      bytes = readFileSync(join(here, v.file));
    } catch {
      continue; // check-manifest.mjs reports a missing file
    }
    const dir = posix.dirname(v.file);
    const got = read(bytes, { resolve: (f) => readFileSync(join(here, posix.normalize(posix.join(dir, f)))) });
    if (v.kind === "accept" && !got.ok) fail(`${v.id}: an accept vector the reference reader refuses (${got.where})`);
    if (v.kind === "reject" && got.ok) fail(`${v.id}: the reference reader accepts it, so it falsifies nothing`);
    if (v.kind === "reject" && !got.ok && got.cls !== v.reject) fail(`${v.id}: refused as ${got.cls} (${got.where}), the manifest says ${v.reject}`);
    if (v.kind !== "accept" && v.kind !== "reject") fail(`${v.id}: kind ${v.kind}; this family carries accept and reject vectors only`);
    if (v.kind === "accept" && got.ok && /minimal-evaluator$/.test(v.id)) {
      minimal++;
      // What a host that needs nothing but its settings states, and no more:
      // settings only, none of them a secret and none of them required.
      const c = got.doc;
      if (c.kind !== "environmentContract" || "profile" in c) fail(`${v.id}: the minimal evaluator's contract must be a contract citing no profile data`);
      else {
        const extra = [
          c.demand.runtime !== undefined && "a runtime",
          c.demand.dependencies.length && "a dependency",
          (c.demand.identities ?? []).length && "an identity registration",
          (c.demand.grants ?? []).length && "a grant",
          c.checks.length && "a check",
          (c.startRefusals ?? []).length && "a start refusal",
          (c.emitters ?? []).length && "an emitter",
          (c.steps ?? []).length && "a step",
          c.settings.some((s) => s.secret !== undefined) && "a secret",
          c.settings.some((s) => s.required !== false) && "a required setting",
        ].filter(Boolean);
        for (const e of extra) fail(`${v.id}: the minimal evaluator's contract states ${e}; it states settings only, none of them needed`);
      }
    }
  }
  if (minimal !== 1) fail(`the ${PROFILE} accept family carries ${minimal} minimal evaluator's contract(s), and must carry one`);

  // 6. No evaluator is named.
  const banned = bannedOf({ core, manifest, readRepo, readFixture });
  if (!banned.names.size || !banned.tokens.size || !banned.words.size) {
    fail("the evaluator-name scan derived an empty banned set; it would pass by looking for nothing");
  }
  const texts = [
    [DOC, doc, false],
    [schemaPath ?? "schema", JSON.stringify(schema), true],
    ["the registry", JSON.stringify(registry), true],
    ...vectors.map((v) => {
      try {
        return [v.file, readFixture(v.file), true];
      } catch {
        return [v.file, "", true];
      }
    }),
  ];
  for (const [where, text, isJson] of texts) for (const f of scan(text, banned, isJson)) fail(`${where} carries ${f}`);

  // 7. And the scan can fail: each banned set, planted in a copy held in memory.
  const sample = vectors.find((v) => v.kind === "accept");
  const vectorText = sample ? readFixture(sample.file) : "{}";
  const planted = (text, needle) => text.replace(/}$/, `,"planted":${JSON.stringify(needle)}}`);
  const controls = [
    ["a registered profile name in the document", doc + `\n\nCompare \`${[...banned.names][0]}\`.\n`, false],
    ["a registered profile token in a vector", planted(vectorText, [...banned.tokens][0]), true],
    ["an evaluator name in a vector", planted(vectorText, `runs on ${[...banned.words][0]}`), true],
  ];
  for (const [what, text, isJson] of controls) {
    if (!scan(text, banned, isJson).length) fail(`the evaluator-name scan passed a copy carrying ${what}, so its green means nothing`);
  }

  return { failures, summary: `${vectors.length} ${PROFILE} vector(s) read, ${classes.size} refusal classes, ${Object.keys(vocab).length} vocabularies` };
}
