# Environment-contract wire specification

**DRAFT. Contract format 0.2.** Sections §E1 to §E10 are **normative** for this draft, and §E2 says what a
draft promises, what promotes it, and what a reader of this draft does with a document of the one before.
Appendices E-A and E-B are not normative; Appendix E-B lists what changed from draft 0.1, member by member.

A composition says what an application is made of ([`APP_COMPOSITION_WIRE.md`](APP_COMPOSITION_WIRE.md)),
and it deliberately says nothing about where the application runs or what it must be given there
(§8.5, §12.6 of that document). A **deployment** of a reduced composition has to be given those things:
settings, secrets, the stores and services it reaches, the registrations and permissions those need, and
the acts that put them in place. This document specifies the **environment contract**, the document that
states them, so that a tool can check an environment against it, and an agent or a person can follow it,
without reading an evaluator's documentation.

| | |
|---|---|
| Contract format version | 0.2 |
| Profile | `environment-contract` |
| Profile version | 0.2 |
| Status | Draft |

## Shared conventions

This document is part of the app-composition specification and cites the same shared conventions,
**binding here on the same terms**: the bytes are the contract; the corpus is the oracle and no
implementation's behaviour is; `wire-fixtures/manifest.json` is the authoritative enumeration and counts
appear nowhere else; conformance is profile-scoped; and normative text names no implementation, product,
vendor or language. A writer writes a contract in the canonical encoding of
[`APP_COMPOSITION_WIRE.md`](APP_COMPOSITION_WIRE.md) §4, so that section's two stated exceptions are
inherited unchanged rather than restated. This document states **no exception** of its own.

---

## §E1. Scope

### §E1.1 What this specifies

1. Two documents of one format (§E3): a **contract**, which states what one deployment of one
   composition must be given, and **profile data**, which states what every host of one evaluator
   profile reads and offers, for a contract to be resolved from.
2. A **setting** and its members (§E4): its name and prose form, its provenance, whether it is a secret,
   what it depends on, who supplies it, its checkable rule, its lifetime, when a change to it takes
   effect, how any of those differ by posture, and the value it takes in a posture.
3. The closed **condition** over one setting's value (§E4.8), which makes a setting required or a
   dependency needed.
4. The closed grammar of a **checkable rule** (§E5): a pattern, an equality with a value derived from
   other settings, or the id of a check the host runs.
5. The **environment demand** (§E6): the dependencies a deployment needs by kind, the settings that carry
   each, the objects inside them, the identity registrations, the grants, and the runtime.
6. A **host check** and an **emitter** (§E7): an argument vector for the application's own entry point,
   what it prints and where its document starts, and what each exit code means; the codes with which the
   entry point refuses to start; what a reader may run; and the order a reader judges in.
7. A **step** (§E8): an act with an actor, an instruction and a postcondition, ordered by what it
   depends on.
8. The **refusal classes** a reader owes (§E9).
9. What an evaluator's profile **may and may not** state in this format (§E10), including a setting whose
   name a composition gives.

### §E1.2 What this does not specify

- **A secret's value.** A contract names the slot a secret is held in and never the value (§E4.3).
- **How a step is performed.** A step states what is done, by whom, and how to tell that it has been
  (§E8). How a tool performs it, how a dependency kind is provided by a particular platform, and how a
  tool probes that an object exists are the tool's. A contract written in those terms would carry one
  platform into a format every platform reads.
- **A workflow.** There are no loops, no conditionals beyond posture, selection and the closed condition
  of §E4.8, and no embedded scripts (§E8.4). The order of steps is what they depend on, and nothing else.
- **The pipeline that delivers the application.** The identity a delivery pipeline signs in as, the
  permissions it holds, and the credentials it reads are the pipeline's, not the deployment's. A contract
  describes what the running deployment must be given. How its artefacts reach it is outside the
  format, and a contract that stated it would have to be revised whenever a delivery route changed,
  though nothing the deployment needs had.
- **Values outside the deployment.** A contract can hold two values it states equal to each other
  (§E5), a value baked in at build time included (§E4.7). It cannot hold a value in a repository's file
  or a pipeline's variable equal to anything, because neither is part of the deployment's environment.
  A tool that writes those files from the contract removes the disagreement rather than detecting it.
- **What a host does with a setting.** That is the evaluator's, and its profile states it in prose
  (`form`) and in the checks it offers (§E7).
- **The composition.** A contract is derived from one, and it does not restate it.

### §E1.3 Terminology

The key words MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, MAY and OPTIONAL are used as
[`APP_COMPOSITION_WIRE.md`](APP_COMPOSITION_WIRE.md) §1.3 uses them. A **reader** decodes a contract or
profile data; a **writer** encodes one. The **application** is the reduced composition as deployed, and
its **entry point** is the program it is started by. A **host** is a deployment's running application.
A **tool** is any program that reads a contract to check, plan or perform an installation; an **agent**
is a model acting through such a tool; an **operator** is a person responsible for the deployment. A
**posture** is the kind of environment a deployment is in (§E4.5). A **selector** is a profile's name for
something a composition may select (§E10.3).

---

## §E2. Status, and what promotes it

**This format is a draft, at 0.2.** A draft makes no stability promise: a member, a vocabulary token, an
ordering or a refusal class may change in a later draft revision without a format break being
declared, and an implementation certifying against a draft certifies against the corpus revision it
names. The composition format's stability is unaffected: this document adds nothing to a composition.

**What promotes it to 1.0 is a host certified against its vectors.** An implementation of the reader,
in a host's tooling, reads every accept vector of the `environment-contract` families to its stated
interpretation and refuses every reject vector for its named class, and the certification is reported
as [`certification/RUNBOOK.md`](certification/RUNBOOK.md) describes. From 1.0, §10.1 and §10.2 of
[`APP_COMPOSITION_WIRE.md`](APP_COMPOSITION_WIRE.md) bind this format exactly as they bind the
composition format.

**Before it was written, the format was measured against an audit** of every hand step in the
installation of one application in production use: its local start, a hosted posture, its production
posture and its build. Each step was mapped to a member that would carry it, and each kind of step no
member carried changed the format or was put outside it with a reason. Appendix E-A records the kinds
and where each is carried; nothing of the audited application is named here, because a format is
specified in its own terms.

**Draft 0.2 was measured against a profile.** The first evaluator profile written in draft 0.1 stated in
prose eight things the format could not say: which settings carry a dependency, a dependency or a
requirement that follows from a setting's value, four kinds of dependency, a setting whose name a
composition gives, the value a setting takes in a posture, where a check's document starts in its output,
and a start the host refuses before any check answers. Each is now a member or a token, and Appendix E-A.5
says why each has the shape it has.

### §E2.1 A document at draft 0.1

**A reader of this draft refuses a document whose `formatVersion` is `0.1`, under
`format-version-unsupported`**, exactly as it refuses any version it does not implement. It does not read
it as a 0.2 document, and it does not read it under 0.1's rules. A draft makes no promise across
revisions, and an implementation certifies against one corpus revision, so a reader that implements two
drafts certifies against neither. No member of 0.1 changed its meaning in 0.2, so a writer of 0.1 moves
to 0.2 by writing `0.2`: every 0.1 document is a 0.2 document once its `formatVersion` says so. Appendix
E-B lists what 0.2 adds.

---

## §E3. The documents

A contract and profile data are each one JSON object. Neither is a tree: each is a record whose members
hold arrays of records, and every record that another can refer to carries an id (§E3.3).

### §E3.1 A contract

#### Members: `contract`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `kind` | string | REQUIRED | Exactly `environmentContract`. |
| `formatVersion` | string | REQUIRED | The format version the contract is written in, `<major>.<minor>`. |
| `profile` | object | OPTIONAL | The profile data the contract was resolved from (§E10.4). Absent when no profile data was used. |
| `postures` | array of strings | REQUIRED | The postures the contract states (§E4.5): non-empty, each a `posture` token, none twice. |
| `settings` | array of objects | REQUIRED | The settings (§E4). May be empty. |
| `demand` | object | REQUIRED | The environment demand (§E6). |
| `checks` | array of objects | REQUIRED | The host checks (§E7.1). May be empty. |
| `startRefusals` | array of objects | OPTIONAL | The exit codes with which the entry point refuses to start before any check answers (§E7.4). |
| `emitters` | array of objects | OPTIONAL | The emitters the host offers (§E7.2). |
| `steps` | array of objects | OPTIONAL | The steps (§E8). |

### §E3.2 Profile data

Profile data is published by the owner of an evaluator's profile, beside the profile document, exactly
as core §8.5 says a vocabulary profile is (§E10). It is written in this format so that a contract can be
resolved from it by any writer and verified against it by any reader.

#### Members: `profileData`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `kind` | string | REQUIRED | Exactly `environmentProfile`. |
| `formatVersion` | string | REQUIRED | As in a contract. |
| `profile` | string | REQUIRED | The registered identifier of the profile the data belongs to. |
| `profileVersion` | string | REQUIRED | The profile's version. |
| `settings` | array of objects | REQUIRED | Every setting a host of the profile reads (§E4), each with the selectors that make a composition need it. |
| `demands` | array of objects | REQUIRED | Which selection demands which dependency kind (§E10.1). |
| `checks` | array of objects | REQUIRED | The host checks every host of the profile offers (§E7.1). |
| `startRefusals` | array of objects | OPTIONAL | The exit codes with which every host's entry point refuses to start before any check answers (§E7.4). |
| `emitters` | array of objects | OPTIONAL | The emitters every host of the profile offers (§E7.2). |
| `steps` | array of objects | OPTIONAL | The steps a selection obliges (§E8). |

#### Members: `profileDemand`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `when` | array of strings | OPTIONAL | The selectors (§E10.3) that demand the dependency; non-empty. Absent means every composition of the profile. |
| `appliesWhen` | object | OPTIONAL | The condition (§E4.8) under which the dependency is needed. Absent means whenever `when` says. |
| `kind` | string | REQUIRED | A `dependencyKind` token (§E6.2). |
| `purpose` | string | REQUIRED | What the dependency is for, in prose. |
| `carriedBy` | array of strings | OPTIONAL | The settings of the data that carry the dependency (§E6.2); non-empty. |

A setting and a step in profile data MAY carry a `when` member, an array of selectors, and in a contract
MUST NOT. A setting, step or demand with no `when` is needed by every composition of the profile. A demand
whose need follows from a setting's value rather than from a selection carries `appliesWhen`, with or
without `when`; with both, it is needed by a composition that selects one of the selectors, when the
condition holds.

A setting in profile data MAY carry a `namedBy` member, a non-empty string, and in a contract MUST NOT. It
declares a setting whose name a composition gives (§E10.5).

### §E3.3 Identity and references

**One id space per document.** A setting's `name`, and the `id` of every dependency, object, identity
registration, group, grant, check, emitter and step, are drawn from one space, and no two of them in one
document may be equal (`id-duplicate`). An id is a non-empty string.

**A reference names an id in the same document.** `dependsOn`, a rule's `equals` and `check`, a
template's references (§E5.1), a condition's `setting` (§E4.8), `carriedBy`, a postcondition,
`refreshStep`, `expiryCheck`, the runtime's `health`, a grant's `principal` and `resource`, and a
`byPosture` key (which names a posture the contract states) each resolve inside the document they are in,
or the document is refused (`reference-unresolved`). A reference resolves only to an id of the kind its
member names: a rule's `check` to a check, a postcondition's `set` and `carriedBy` to a setting, and so
on. A template's references and a condition's `setting` resolve to a setting declared by name, never to
one that carries `namedBy`, whose name the document does not hold (§E10.5).

### §E3.4 Reading and writing

A writer writes the members of each object in the order of its table and in the canonical encoding of
core §4. A reader reads a document whole and refuses it whole (core §9). A reader MUST ignore a member
it does not know, and MUST NOT re-emit it, on exactly the terms of core §9.3: the next additive member
must not break a reader written before it. A boolean is a JSON `true` or `false` here, not core §4.5's
string spelling, because a contract carries no composition node.

---

## §E4. Settings

### §E4.1 The members of a setting

#### Members: `setting`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `name` | string | REQUIRED | The setting's name, exactly as the host reads it. |
| `form` | string | REQUIRED | Its form in prose, for a person: what it holds and how it is written. |
| `scope` | string | OPTIONAL | A `scope` token (§E4.7). Absent means `run`. |
| `required` | boolean | OPTIONAL | Whether the host needs it set. Absent means `true`. |
| `whenUnset` | string | OPTIONAL | What the host does without an optional setting, in prose. Present only when `required` is `false`. |
| `requiredWhen` | object | OPTIONAL | The condition (§E4.8) under which the host needs it set after all. Present only when `required` is `false`. |
| `provenance` | string | REQUIRED | A `provenance` token (§E4.2). |
| `value` | string | OPTIONAL | The value. Present exactly when `provenance` is `constant`, and never on a secret (§E4.3). |
| `secret` | object | OPTIONAL | Present when the value is a secret: the slot it is held in (§E4.3). |
| `dependsOn` | array of strings | OPTIONAL | Ids that must exist, or be set, before this setting can be (§E8.3). |
| `actor` | string | REQUIRED | An `actor` token (§E4.4): who supplies the value. |
| `rule` | object | OPTIONAL | Its checkable rule (§E5). |
| `lifetime` | string | OPTIONAL | A `lifetime` token (§E4.6). Absent means `stable`. |
| `expiryCheck` | string | OPTIONAL | The check that reports how long the value remains valid. Present exactly when `lifetime` is `expiring`. |
| `takesEffect` | string | OPTIONAL | A `takesEffect` token (§E4.6). Absent means `start`. |
| `refreshStep` | string | OPTIONAL | The step that makes the host re-read the value. Present exactly when `takesEffect` is `refresh`. |
| `byPosture` | object | OPTIONAL | What differs in a posture, keyed by posture (§E4.5). |

A member that this table says is present only under a condition, present when the condition does not
hold, is refused (`member-unexpected`). A conditionally required member absent when its condition holds
is refused (`member-absent`).

### §E4.2 Provenance

Where a value comes from. It decides who can supply it and whether a tool may ever see it.

#### Vocabulary: `provenance`

| Token | Meaning |
|---|---|
| `operator` | Supplied by a person, from knowledge or a decision the tool does not hold. |
| `generated` | Generated by a tool into its slot, once, and seen by nobody. Only a secret is `generated`. |
| `provisioned` | Created by a step that creates the thing the value identifies or opens (a store, a key), and read from it. |
| `derived` | Computed from other settings by the setting's `equals` rule (§E5), which is then REQUIRED. |
| `constant` | Fixed by the evaluator. The setting carries its `value`. |

A `derived` setting with no `equals` rule is refused (`rule-invalid`). A `generated` setting that is not
a secret is refused (`member-absent`, naming `secret`).

### §E4.3 Secrets

**A contract carries a secret's slot name and never its value.** A setting whose `secret` member is
present holds a secret; its `secret` object has one member:

#### Members: `secret`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `slot` | string | REQUIRED | The name of the slot the value is held in: a template (§E5.1), so a slot named after another setting is stated as such. |

A secret setting carrying a `value`, or whose provenance is `constant`, is refused
(`secret-value-present`): a document that carries a secret is a secret, and a contract is meant to be
read, copied, diffed and published with the application. **A secret's value appears in no other member
either.** A secret setting whose posture variant carries a `value` (§E4.5), and a condition that names a
secret setting (§E4.8), whose `values` would be candidate values of the secret and whose judging would
need the value read, are refused under the same class.

**A reader MUST NOT accept, read back or print a secret's value.** A reader that checks a secret
setting checks that its slot holds a value and that the value satisfies its rule, and reports the slot
name and the verdict, never the value, nor any part or digest of it a person could use to recover it.
A tool that needs a secret supplied asks for the slot to be filled by the actor the setting names, and
does not take the value through its own input.

### §E4.4 Actors

Who performs an act: who supplies a setting's value, creates an object, registers an identity, writes a
grant or performs a step.

#### Vocabulary: `actor`

| Token | Meaning |
|---|---|
| `tool` | The tool, with no person involved. |
| `agent` | A model acting through the tool, within what the tool permits. |
| `operator` | A person responsible for the deployment. An act a tool cannot perform, or must not (a consent, a secret's value, a step in an interactive console), is the operator's. |
| `thirdParty` | A party who is neither: the owner of a service the deployment reaches but does not control. The contract can say what must be done and how to tell; it cannot assume anyone it can ask. |

### §E4.5 Postures, and what varies by posture

A posture is the kind of environment one deployment is in. A contract states the postures it covers,
and every entry of a contract applies in all of them unless it says otherwise.

#### Vocabulary: `posture`

| Token | Meaning |
|---|---|
| `local` | On one person's machine, for development or evaluation. Its stores may be local substitutes. |
| `demo` | Hosted and reachable, holding data that is not anyone's real business. |
| `production` | Hosted, holding real data, under the controls that data needs. |

A setting's `byPosture` member is an object whose keys are postures the contract states, and whose
values are **variants**: what differs for the setting in that posture. A key naming a posture the
contract does not state is refused (`reference-unresolved`).

#### Members: `postureVariant`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `absent` | boolean | OPTIONAL | `true`: the setting MUST NOT be set in this posture. When present, no other member is (`member-unexpected`). |
| `required` | boolean | OPTIONAL | Replaces `required` in this posture. |
| `provenance` | string | OPTIONAL | Replaces `provenance` in this posture. |
| `value` | string | OPTIONAL | The value the setting takes in this posture. Never on a secret (§E4.3). |
| `actor` | string | OPTIONAL | Replaces `actor` in this posture. |
| `rule` | object | OPTIONAL | Replaces `rule` in this posture. |

A variant replaces the members it carries and leaves the rest as the setting states them. That is the
only way posture enters a setting: a rule that holds in one posture and not another, a value made by
hand in one posture and provisioned in another, a setting that must be unset in one posture, and a
value that serves one posture are all variants.

**A variant's `value` is the value the setting takes in that posture.** For a setting whose provenance in
the posture is `constant`, it replaces the setting's `value`. For any other setting it is the value
whoever the setting's `actor` names sets for the deployment to serve the posture, and a reader judging a
deployment in that posture holds a set value to it as it holds a value to a rule. It is how a host that
does not read a posture of its own says which value of which of its settings serves one: the posture is
the format's, and the value is the host's. It is not a default: a setting that is unset is unset, and its
`whenUnset` says what the host then does. A `required` setting stays required, and a posture variant's
`value` does not satisfy it on the deployment's behalf.

A variant that replaces `required` replaces it whole: with `true`, the setting is required in that posture
whatever its condition (§E4.8) says; with `false`, the condition applies there as it does elsewhere. A dependency, an identity registration, a grant, a check or a step that applies only in some
postures carries a `postures` array naming them, and a different entry for each where they differ.

### §E4.6 Lifetime, and when a change takes effect

#### Vocabulary: `lifetime`

| Token | Meaning |
|---|---|
| `stable` | The value may be changed whenever the deployment's owner chooses. |
| `once` | Set once for the deployment's life. Replacing it is a migration of what depends on it, not a change of setting, and a tool MUST NOT replace it. |
| `expiring` | A credential that expires. `expiryCheck` names the check that reports how long it remains valid. |

#### Vocabulary: `takesEffect`

| Token | Meaning |
|---|---|
| `start` | The host reads the value at start, so a change takes effect at the next start. |
| `read` | The host reads the value each time it uses it. |
| `refresh` | The host holds the value until it is made to re-read it, which a start alone may not do. `refreshStep` names the step that does it. |

### §E4.7 Scope

#### Vocabulary: `scope`

| Token | Meaning |
|---|---|
| `run` | Read by the running host. |
| `build` | Read when the application is built, and baked into an artefact. A change takes effect at the next build. |

A build-scoped setting that must equal a run-scoped one says so by its `equals` rule (§E5), which is how
a value baked into a client is held to the value the server reads.

### §E4.8 Conditions

A condition is what a host decides by one setting's value: that another setting is required, or that a
dependency is needed. It is data, not an expression: one setting's name and the values that make it hold.

#### Members: `condition`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `setting` | string | REQUIRED | The name of a setting the document declares by name (§E3.3). |
| `values` | array of strings | REQUIRED | The values that make the condition hold; non-empty, none twice. |

**A condition holds when the setting it names is set and its value is one of `values`**, compared code
point for code point. It does not hold when the setting is unset, or when the setting must be absent in
the posture being judged (§E4.5). There is no other comparison, no negation, no second setting and no
nesting. A host that accepts a value in any letter case lists the spellings it means, or holds the
setting to one spelling by its rule (§E5).

A condition is carried in three places, and means the same in each:

- a setting's `requiredWhen` (§E4.1): the setting is required when the condition holds;
- a dependency's `appliesWhen` (§E6.2): the application needs the dependency when the condition holds;
- a profile demand's `appliesWhen` (§E3.2): the demand applies when the condition holds, and a writer
  carries the condition into the dependency it resolves the demand to (§E10.3).

The setting a condition names is a dependency of the entry that carries the condition: its value must be
known before what it decides can be. So a condition that names its own setting, or that closes a loop
with other conditions or with `dependsOn`, is refused (`dependency-cycle`, §E8.3). A condition naming no
setting the document declares by name is refused (`reference-unresolved`), one naming a secret setting is
refused (`secret-value-present`, §E4.3), and one whose `values` is empty or lists a value twice is
refused (`member-value-invalid`).

---

## §E5. Checkable rules

A rule is an object with **exactly one** of the following members. None, two, or a member whose value
does not meet its grammar, is refused (`rule-invalid`).

#### Members: `rule`

| Member | Type | Meaning |
|---|---|---|
| `pattern` | string | The value matches this pattern, whole. The pattern is an I-Regexp (RFC 9485), so that every reader matches it the same way. |
| `equals` | string | The value equals this template's expansion (§E5.1). |
| `check` | string | The id of a host check (§E7.1) that judges the value; the setting satisfies the rule when that check passes. |

A rule that needs code is the host's, as a check the host offers, and the rule is then that check's id.
A reader that cannot run the check (it has no environment, or no host) reports the rule as not judged;
it does not treat it as satisfied.

### §E5.1 Templates

A template is literal text with references. `{NAME}` is replaced by the value of the setting named
`NAME`; `{{` and `}}` stand for literal braces. A template with an unpaired brace, or an empty reference
(`{}`), is refused (`rule-invalid`, or `member-value-invalid` in a slot name). A reference naming no
setting of the document is refused (`reference-unresolved`). Every setting a template references is a
dependency of the setting that carries it, whether or not `dependsOn` repeats it.

---

## §E6. The environment demand

What must exist around the application, with no platform named.

#### Members: `demand`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `dependencies` | array of objects | REQUIRED | What the application reaches (§E6.2). May be empty. |
| `identities` | array of objects | OPTIONAL | The identity registrations it needs (§E6.4). |
| `grants` | array of objects | OPTIONAL | The permissions that must be granted (§E6.5). |
| `runtime` | object | OPTIONAL | What it runs on (§E6.6). |

### §E6.1 Order inside the demand

Every entry of the demand MAY carry `dependsOn`, and is ordered by it exactly as a step is (§E8.3): a
grant on an object depends on the object, and an object on its dependency, whether or not either says
so.

### §E6.2 Dependencies

#### Members: `dependency`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `kind` | string | REQUIRED | A `dependencyKind` token. |
| `purpose` | string | REQUIRED | What the application uses it for, in prose. |
| `postures` | array of strings | OPTIONAL | The postures it applies in. Absent means every posture the contract states. |
| `appliesWhen` | object | OPTIONAL | The condition (§E4.8) under which the application needs it, in the postures it applies in. Absent means it is needed in each of them. |
| `reach` | string | OPTIONAL | A `reach` token: how the application reaches it. |
| `objects` | array of objects | OPTIONAL | What must exist inside it (§E6.3). |
| `carriedBy` | array of strings | OPTIONAL | The names of the settings that carry it; non-empty. |
| `actor` | string | REQUIRED | Who makes it exist. |
| `dependsOn` | array of strings | OPTIONAL | As §E6.1. |

**`carriedBy` names the settings through which the application reaches the dependency**: its address,
its connection, the credential it is opened with. Where the host offers alternatives (one setting for one
kind of store, two for another), it lists every setting of every alternative, and which of them a
deployment sets is the deployment's choice, which their own conditions may state. A name that is not a
setting of the document is refused (`reference-unresolved`). It says which settings, not what comes first:
it adds nothing to the order (§E8.3), so a setting that is provisioned from the dependency still says so
by its `dependsOn`. A dependency reached through no setting of the host, through a secret store or
through something the composition carries, has no `carriedBy`.

#### Vocabulary: `dependencyKind`

| Token | Meaning |
|---|---|
| `relationalStore` | A relational database the application reads and writes. |
| `blobStore` | A store of named binary objects. |
| `secretStore` | A store of named secret slots (§E4.3). |
| `keyStore` | A store of cryptographic keys that are used in place and never exported. |
| `messageQueue` | A queue or topic the application sends to or receives from. |
| `cache` | A store whose loss costs time and not data. |
| `externalSource` | A store owned by a third party that the application reads. |
| `packageSource` | A source the application's packages are restored from when it is built. |
| `vectorStore` | A store of vectors the application writes and searches by similarity. |
| `inferenceService` | A service that runs a model on what the application sends and returns what the model produces. |
| `embeddingService` | A service that turns what the application sends into vectors. What it produced is kept, so changing it is a migration of those vectors. |
| `sink` | A destination the application sends records or messages to and never reads back: a trail kept as evidence, a collector of measurements, a relay that delivers to people. Which of those it is, is the dependency's `purpose`. |

#### Vocabulary: `reach`

| Token | Meaning |
|---|---|
| `public` | Over a public network, with no restriction on who may connect. |
| `restricted` | Over a public network, admitting only the addresses or identities it names. |
| `private` | Over a network that is not public. |

### §E6.3 Objects inside a dependency

A dependency is rarely enough on its own: a database needs the principal the application connects as
and the namespace it writes in, a blob store the container the application writes to, a key store the
key the application signs with.

#### Members: `object`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `kind` | string | REQUIRED | An `objectKind` token. |
| `name` | string | REQUIRED | Its name inside the dependency: a template (§E5.1). |
| `actor` | string | REQUIRED | Who creates it. |
| `lifetime` | string | OPTIONAL | A `lifetime` token. A key that must never be replaced is `once`. |

#### Vocabulary: `objectKind`

| Token | Meaning |
|---|---|
| `principal` | An identity inside the dependency (a login, a role) that something connects as. |
| `namespace` | A named partition the application's data lives in (a schema, a database). |
| `container` | A named collection of objects in a blob store. |
| `key` | A key in a key store. |
| `slot` | A named slot in a secret store. |

### §E6.4 Identity registrations

#### Members: `identity`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `purpose` | string | REQUIRED | What signs in through it, in prose. |
| `postures` | array of strings | OPTIONAL | As a dependency's. |
| `audience` | string | OPTIONAL | The identifier tokens are issued for: a template. |
| `redirects` | array of objects | OPTIONAL | Where sign-in returns to. |
| `scopes` | array of strings | OPTIONAL | The scopes it exposes. |
| `roles` | array of strings | OPTIONAL | The roles it defines. |
| `claims` | array of strings | OPTIONAL | The claims tokens issued through it must carry. |
| `groups` | array of objects | OPTIONAL | The groups the application reads membership of. |
| `requirements` | array of objects | OPTIONAL | Further properties the registration must have, as key and value, in the identity provider's own terms. |
| `actor` | string | REQUIRED | Who registers it. |

#### Members: `redirect`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `flow` | string | REQUIRED | A `flow` token. |
| `uri` | string | REQUIRED | The address sign-in returns to: a template. |

#### Vocabulary: `flow`

| Token | Meaning |
|---|---|
| `browser` | Code in a browser redeems the sign-in, holding no secret. |
| `server` | The server redeems the sign-in, holding a secret or a certificate. |

#### Members: `group`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `purpose` | string | REQUIRED | What membership grants, in prose. |

#### Members: `requirement`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `key` | string | REQUIRED | The property, in the identity provider's terms. |
| `value` | string | REQUIRED | Its required value. |

### §E6.5 Grants

A permission that must be granted, and what it takes to grant it.

#### Members: `grant`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `principal` | string | REQUIRED | Who is granted: `application` (the deployment's own identity), `operator`, or the id of a principal object, an identity registration or a group. |
| `resource` | string | REQUIRED | What on: the id of a dependency or of an object. |
| `permissions` | array of strings | REQUIRED | The permissions, non-empty, in the terms of the platform that holds the resource. |
| `requires` | string | REQUIRED | What whoever writes the grant must itself hold, in prose, so that an act is not attempted by someone who cannot perform it. |
| `postures` | array of strings | OPTIONAL | As a dependency's. |
| `actor` | string | REQUIRED | Who writes it. |
| `dependsOn` | array of strings | OPTIONAL | As §E6.1. |

### §E6.6 The runtime

#### Members: `runtime`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `packaging` | string | REQUIRED | A `packaging` token. |
| `platform` | string | OPTIONAL | The runtime the application needs, in its profile's terms. |
| `health` | string | OPTIONAL | The id of the check that reports the running host healthy. |

#### Vocabulary: `packaging`

| Token | Meaning |
|---|---|
| `package` | The application is a published package run on a runtime the environment supplies. |
| `container` | The application is a container image. |

---

## §E7. Host checks and emitters

This is the place where data selects behaviour: a contract names commands, and a reader runs them. So the
shape is narrow, and §E7.3 states exactly what a reader runs and what is and is not claimed about it.

### §E7.1 A host check

A check is something the **application's own entry point** answers when started with an argument
vector. It is not a command line: there is no program name in it, no shell, and nothing in it is
expanded.

#### Members: `check`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `args` | array of strings | REQUIRED | The argument vector, non-empty, passed to the entry point verbatim. |
| `needs` | string | REQUIRED | A `needs` token: what must exist for the check to answer. |
| `prints` | object | REQUIRED | What it prints. |
| `exits` | array of objects | REQUIRED | What each exit code means. |
| `postures` | array of strings | OPTIONAL | As a dependency's. |

#### Vocabulary: `needs`

| Token | Meaning |
|---|---|
| `settings` | The settings, and nothing running: the entry point answers and exits. |
| `running` | A running host, which the entry point reaches. |

#### Members: `prints`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `format` | string | REQUIRED | A `printFormat` token. |
| `start` | string | OPTIONAL | A `documentStart` token: where the document starts in the output. Present only when `format` is `json`. Absent means `whole`. |
| `describes` | string | REQUIRED | What the output says, in prose. |

The output is what the entry point writes to its standard output.

#### Vocabulary: `printFormat`

| Token | Meaning |
|---|---|
| `text` | Lines for a person. |
| `json` | One JSON document. |

#### Vocabulary: `documentStart`

| Token | Meaning |
|---|---|
| `whole` | The output is the document, and nothing else. |
| `lastLine` | The document is the output's last line that is not empty. The lines before it are not part of it. |
| `fromOpeningLine` | The document starts at the output's first line whose first character is `{` or `[`, and runs to the end of the output. The lines before it are not part of it. |

`start` is how a host whose entry point writes other lines to the same output (what it logs as it
starts, say) states where its document is. It is a closed vocabulary and not a pattern: a reader finds
the document the same way whichever reader it is. **A reader that does not find the document where
`start` says, or finds there something that is not one JSON document, reports the check `inconclusive`**,
whatever its exit code.

#### Members: `exit`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `code` | integer | REQUIRED | An exit code, 0 to 255. |
| `means` | string | REQUIRED | An `exitMeaning` token. |
| `says` | string | REQUIRED | What the code means for this check, in prose. |

#### Vocabulary: `exitMeaning`

| Token | Meaning |
|---|---|
| `pass` | What the check judges holds. |
| `fail` | What the check judges does not hold. |
| `inconclusive` | The check could not judge. |

A check's `exits` names exit code 0 and names no code twice, or the document is refused
(`check-exits-invalid`). An exit code a running check returns that its `exits` does not name is reported
`inconclusive`, never `pass`, unless the document's `startRefusals` names it (§E7.4). A check whose `args` is a string, or is empty, or holds anything but
strings, is refused (`check-command-invalid`): a string is the shell form this section exists to rule
out, and an empty vector would start the application rather than ask it anything.

### §E7.2 An emitter

An emitter is something the application's own entry point writes, when started with an argument vector:
a deployment template for a target, or the settings wiring for one.

#### Members: `emitter`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `target` | string | REQUIRED | What it emits for, in its profile's terms. |
| `args` | array of strings | REQUIRED | As a check's. |
| `writes` | string | REQUIRED | What it writes, and where, in prose. |
| `exits` | array of objects | REQUIRED | As a check's. |

An emitter is refused on exactly a check's terms (`check-command-invalid`, `check-exits-invalid`).

### §E7.3 What a reader runs, and what is and is not claimed

**A reader runs nothing but the application's own entry point**, with an argument vector a check or an
emitter of the contract states, passed verbatim, without a shell, and with nothing in it expanded. It
runs no other program a contract or profile data names, and none is named: neither document has a
member that could name one. Where the contract cites profile data (§E10.4), a reader refuses the
contract unless the data's digest matches the citation, and unless every check and emitter the contract
states under an id the data also states is identical to the data's.

What that claims:

- that the only code a reader starts is the application being installed, which the operator chose to
  deploy, so reading a contract adds no program the deployment did not already trust;
- that where a contract cites profile data, the commands it runs under the data's ids are the ones the
  data, at that digest, states.

What it does **not** claim:

- that the entry point's handling of an argument vector is safe, or does only what `prints` says;
- that profile data matching its digest is genuine. The digest binds a contract to the bytes it was
  written against. Whether those bytes are the publisher's is a question for the channel the data was
  fetched through, which this document does not specify;
- that a check's `pass` makes the environment work, or that a writer resolved the profile's selectors
  (§E10.3) correctly for the composition;
- anything about a check or emitter a contract states under an id the profile data does not state. Such
  an entry is the writer's own, and is exactly as trustworthy as the writer.

### §E7.4 A start the host refuses

Before any check answers, an entry point reads its settings, and a host may refuse to start on a value it
cannot accept: the process ends before the check is reached. Such an exit says the settings were refused,
and it is the same whichever check was asked. A document states those exits once, in `startRefusals`.

#### Members: `startRefusal`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `code` | integer | REQUIRED | An exit code, 1 to 255, with which the entry point refuses to start. |
| `says` | string | REQUIRED | What the refusal means, and how the entry point says which setting it refused, in prose. |

**An exit code a check returns that its own `exits` does not name, and that `startRefusals` names, is
reported `fail`**, with the refusal's `says`: the environment did not hold what the host needs, which is
what the check would have judged had it been reached. A code a check's `exits` names keeps that check's
meaning. A code neither names is `inconclusive`, as §E7.1 says. A `startRefusals` naming code 0, naming a
code twice, or naming one outside 1 to 255 is refused (`check-exits-invalid`). A contract resolved from
profile data carries the data's start refusals.

### §E7.5 The order a reader judges in

**A reader judges what it can judge itself before it starts the entry point.** A reader that holds the
values of a deployment's settings, and a contract (with the profile data it cites, where it cites any),
judges first, without running anything: that each required setting is set, counting a setting with
`requiredWhen` as required when its condition holds; that each set value satisfies its rule where the
rule's form is `pattern` or `equals`, and equals the value its posture variant states where there is one;
and which dependencies are needed, by `postures` and `appliesWhen`. It reports each failure there,
naming the setting.

**It runs the host's checks second.** A rule whose form is `check`, and whatever only the host can
judge, is answered by running the check, and a start the host refuses (§E7.4) then reports what the
reader has usually found already. Judged in the other order, a value the reader could have named would
reach it only as an exit code. A reader that holds no values judges the document alone and runs nothing.

---

## §E8. Steps

A step is an act that must be performed for the deployment to work, which no setting carries: creating
something, registering something, granting something, filling a slot, or confirming that a running host
is ready for use.

### §E8.1 The members of a step

#### Members: `step`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | Its id. |
| `actor` | string | REQUIRED | Who performs it. |
| `instruction` | string | REQUIRED | What is done, in prose, for whoever performs it. |
| `stage` | string | OPTIONAL | A `stage` token. Absent means `beforeStart`. |
| `postures` | array of strings | OPTIONAL | As a dependency's. |
| `dependsOn` | array of strings | OPTIONAL | What must be done or exist first (§E8.3). |
| `postcondition` | object | REQUIRED | How to tell it has been done (§E8.2). |

#### Vocabulary: `stage`

| Token | Meaning |
|---|---|
| `beforeStart` | Performed before the host starts. |
| `afterStart` | Performed once the host is running: something that is not a fault, and that stops the application being usable until it is done. |

An `instruction` is how a step a tool cannot perform (one in an interactive console, one a third party
performs) is carried: the actor says who, the instruction says what, and the postcondition is what a
tool checks before it goes on.

### §E8.2 Postconditions, and waiting

A postcondition is an object with **exactly one** of `check`, `set` or `exists`; with none, two, or a
`wait` beside anything but `check`, it is refused (`postcondition-invalid`).

#### Members: `postcondition`

| Member | Type | Meaning |
|---|---|---|
| `check` | string | The id of a host check that passes once the step is done. |
| `wait` | integer | Beside `check` only: the step is done when the check passes within this many seconds, polled. A postcondition that only becomes true after a while is stated this way, with its bound. |
| `set` | array of strings | The names of settings that are set and satisfy their rules once the step is done. |
| `exists` | array of strings | The ids of demand entries (dependencies, objects, identity registrations, groups, grants) that exist as stated once the step is done. How a tool finds that out is the tool's. |

### §E8.3 Order

The order of a contract is a partial order. `dependsOn` states it, together with four references that
are dependencies of the entry carrying them: a template's references (§E5.1), a condition's `setting`
(§E4.8), a grant's `principal` and `resource`, and an object's place inside its dependency. The other
references are not: a rule's or a postcondition's check, a postcondition's `set` and `exists`,
`refreshStep`, `expiryCheck` and the runtime's `health` say how to tell, and `carriedBy` says which, not
what comes first. The order covers settings, demand entries and
steps alike: a setting whose value comes from a step depends on the step, a step that must follow the
creation of a dependency depends on the dependency, and a refresh that must follow a slot being filled
depends on the setting. A dependency cycle is refused (`dependency-cycle`).

### §E8.4 Not a workflow language

This is the whole of what orders and selects acts and entries: `dependsOn`, `postures`, the condition of
§E4.8 and, in profile data, `when` and `namedBy`. There is no loop, no condition on a value but that one
(one setting's value, compared for equality with a list), no retry beyond a postcondition's bounded
`wait`, and no member that carries code. A contract that needed one would be describing a program, and the
specification's family has a format for programs; this is not it.

---

## §E9. Refusals

A reader that refuses a document refuses it whole (core §9), and names the class.

### §E9.1 Reader classes

| Class | Refused when |
|---|---|
| `document-malformed` | The bytes are not one well-formed JSON object. |
| `document-kind-invalid` | `kind` is neither `environmentContract` nor `environmentProfile`. |
| `format-version-unsupported` | `formatVersion` names a version the reader does not implement, draft 0.1 among them (§E2.1). |
| `member-absent` | A REQUIRED member is absent, or a conditionally required one is absent when its condition holds. |
| `member-type-invalid` | A member's JSON type is not the one its table states. |
| `member-value-invalid` | A member's value has the right type and breaks the grammar its section states: an empty id, a version not `<major>.<minor>`, a digest not 64 lowercase hexadecimal digits, an absolute or empty profile path, a posture listed twice, a condition's value listed twice, an empty array where one is REQUIRED non-empty. |
| `member-unexpected` | A member is present where its section says it MUST NOT be. |
| `vocabulary-token-unknown` | A member that takes a token of a closed vocabulary of this document holds another. |
| `id-duplicate` | Two entries of one document share an id (§E3.3). |
| `reference-unresolved` | A reference names no id of the kind its member requires, or a posture the contract does not state (§E3.3). |
| `dependency-cycle` | The order of §E8.3 has a cycle. |
| `rule-invalid` | A rule is not exactly one of its forms, its pattern is not an I-Regexp, its template is malformed, or a `derived` setting has no `equals` rule. |
| `postcondition-invalid` | A postcondition is not exactly one of its forms, or carries a `wait` beside anything but `check`. |
| `secret-value-present` | A secret setting carries a value, is `constant`, or has a posture variant that carries a value, or a condition names a secret setting (§E4.3). |
| `check-command-invalid` | A check's or emitter's `args` is not a non-empty array of strings (§E7.1). |
| `check-exits-invalid` | A check's or emitter's `exits` names no exit code 0, names a code twice, or names one outside 0 to 255; or `startRefusals` names code 0, a code twice, or one outside 1 to 255 (§E7.4). |
| `profile-citation-mismatch` | The cited profile data cannot be read, its SHA-256 differs from the citation's, it states another profile or version, or it states a check or emitter under an id the contract also states, differently (§E10.4). |

Every class has at least one reject vector in the `environment-contract-reject` family, and each vector
exhibits exactly one fault. A reader that refuses a vector for a class other than the one it names has
not certified it.

### §E9.2 What a reader must not refuse

A member it does not know (§E3.4). An empty `settings`, `checks` or `dependencies` array: a deployment
that needs nothing has a contract that says so. A contract with no `profile`: a writer that resolved
nothing from profile data cites none.

---

## §E10. How a profile fills it in

An evaluator's profile, published by its owner (core §8.5), states its environment facts in this
format, as profile data beside its profile document. This section binds every profile that does, in the
manner core §2.3 binds every evaluator profile.

### §E10.1 What a profile may state

- **Its settings**: every setting a host of the profile reads, with each member of §E4, and the
  selectors that make a composition need it (`when`). Among them, settings whose name a composition
  gives (`namedBy`, §E10.5), the conditions under which a setting is required (§E4.8), and the value a
  setting takes in a posture (§E4.5).
- **Its rules**: a pattern, an equality, or the id of one of its own checks.
- **The dependency kind each selection demands** (`demands`): which of the composition's selections, or
  which values of its own settings (`appliesWhen`), need a relational store, a blob store, a secret
  store, and so on, and which of its settings carry each (`carriedBy`). That a particular selection or
  value demands a particular kind is the profile's fact; the kinds are this document's.
- **Its checks and emitters**: the argument vectors its hosts' entry point answers, with what each
  prints, where each printed document starts, and what each exit code means; and the codes with which
  its hosts' entry point refuses to start (`startRefusals`).
- **Its steps**: the acts a selection obliges, with their actors and postconditions.
- **Its own terms where this document leaves them open**: an emitter's `target`, the runtime's
  `platform`, an identity requirement's key, a grant's permissions, and every name and prose form.

### §E10.2 What a profile may not do

A profile MUST NOT:

- add a member to any object of this document, or give an existing member another meaning;
- add a token to a closed vocabulary of this document (§E4 to §E8), or use one in another sense;
- change the encoding (§E3.4), or how a reference or a template resolves;
- weaken a refusal class of §E9.1, or let a reader run anything §E7.3 does not admit;
- carry a secret's value, in profile data or in a default.

A profile that needed any of these would be describing a different format, and saying so is cheaper
than discovering it. A vocabulary or member that would serve every profile is proposed to this document.

### §E10.3 Selectors

A selector is a string the profile defines, naming something a composition may select: one of its node
kinds, a token in one of its slots, a pairing of the two. This document does not interpret it. A writer
resolving a contract for a composition takes, from the profile data, every setting, demand and step with
no `when` and every one with a selector the composition selects, and nothing else. How a selector is
matched against a composition is the profile's to state, in its profile document.

A writer resolves each demand it takes to one dependency of the contract, under an id of its own
choosing, with the demand's `kind`, `purpose` and `appliesWhen` as the data states them, and its
`carriedBy` keeping the settings the writer also took (the member is omitted when none is left). A
demand's `appliesWhen` is not decided by the writer, because the setting it names is set later, by the
deployment. A demand or a setting whose condition names a setting the writer did not take is not taken
either: the host does not read that setting, so the condition never holds. It resolves a setting that
carries `namedBy` as §E10.5 says, and it carries the data's
`startRefusals` into the contract.

### §E10.4 Citing profile data, and the digest

A contract resolved from profile data cites it:

#### Members: `profileCitation`

| Member | Type | Presence | Meaning |
|---|---|---|---|
| `id` | string | REQUIRED | The profile's identifier, as the data's `profile` states it. |
| `version` | string | REQUIRED | The profile's version, as the data's `profileVersion` states it. |
| `file` | string | REQUIRED | Where the data is, as a relative path with `/` separators, resolved against the directory the contract is read from. Profile data is placed beside the contract it is cited by. |
| `sha256` | string | REQUIRED | The SHA-256 of the data's bytes as the file holds them, 64 lowercase hexadecimal digits. |

A reader reads the file, computes the digest over its bytes exactly as found, reads it as profile data
under this document, and refuses the contract (`profile-citation-mismatch`) when the file cannot be
read, the digest differs, the data names another profile or version, or a check or emitter the contract
states under an id the data states is not identical to the data's. A fault in the data itself is refused
under its own class. The digest is over bytes, so it needs no canonical form; it binds a contract to the
data it was resolved from, and §E7.3 says what that does and does not establish.

### §E10.5 Settings a composition names

Some settings are not the profile's to name: a composition's member gives the name, and the host reads
the setting under it (a member that says which setting holds a key, say). Profile data declares such a
setting with `namedBy`, a string the profile defines, naming the member of a composition that gives the
name. How that member is matched against a composition is the profile's to state, in its profile
document, exactly as a selector's is (§E10.3). Every other member of the setting is stated as for any
setting, and its `name` is the data's own id for it, by which `dependsOn`, `carriedBy` and a
postcondition's `set` in the data name it.

A writer resolving a contract declares the setting once for each distinct name the composition gives
through that member, and not at all when it gives none (and, where the setting also carries `when`, only
when the composition selects one of those selectors as well). Each declaration has the name the
composition gives, every other member as the data states it, and no `namedBy`; a secret slot the data
states as the data's id for the setting is the given name too. Wherever the data names the setting by its
id, the contract names every declaration it became.

A template or a condition cannot name such a setting (§E3.3): each needs one value, and the data cannot
say which of the names a composition gives it would be. A contract carrying `namedBy` is refused
(`member-unexpected`): by the time a contract exists, every name has been given.

---

## Appendix E-A: Rationale *(non-normative)*

### E-A.1 Kinds of installation step, and where each is carried

The audit §E2 describes found the first members proposed (a setting's provenance, secret, dependencies,
actor and rule; three postures; a demand; host checks and emitters) carried values well and acts,
order and permission poorly. Each kind of step they did not carry, and where it is carried now:

| Kind of step | Where it is carried |
|---|---|
| Credentials to restore the application's packages | A `packageSource` dependency (§E6.2), a `build`-scoped secret setting (§E4.7), and a grant on the source (§E6.5) |
| Order between acts | `dependsOn` across settings, demand entries and steps, and the references that imply it (§E8.3) |
| Waiting for something to become ready | A postcondition's `check` with a bounded `wait` (§E8.2) |
| A host that holds a value until it is made to re-read it | `takesEffect: refresh` and its `refreshStep` (§E4.6) |
| A step in an interactive console | A step whose actor is `operator`, with an instruction and a postcondition (§E8) |
| Permissions, and the privilege needed to write them | A grant, with its `requires` (§E6.5) |
| Objects inside a dependency | A dependency's `objects` (§E6.3) |
| An identity registration's detail beyond its redirects | An identity's audience, scopes, roles, claims, groups and requirements (§E6.4) |
| Values that must agree across places | An `equals` rule between values the contract states (§E5); a place outside the deployment is outside the format (§E1.2) |
| A setting that must be unset | A posture variant with `absent` (§E4.5) |
| A value set once, never replaced | `lifetime: once`, on a setting or an object (§E4.6, §E6.3) |
| A secret a tool generates | `provenance: generated` (§E4.2) |
| Provenance and rules that differ by posture | Posture variants (§E4.5) |
| A running host that is not usable until something is done | A step at stage `afterStart` (§E8.1) |
| The identity and credentials of a delivery pipeline | Outside the format (§E1.2) |
| A credential that expires | `lifetime: expiring` and its `expiryCheck` (§E4.6) |
| An act by a party who is neither tool, agent nor operator | The actor `thirdParty` (§E4.4) |

### E-A.2 Why a record and not a tree

A composition is a tree because its parts contain each other. A contract's entries do not; they depend
on each other, which is a different relation, and §E8.3 states it directly. A tree would have imposed a
containment the subject does not have, and made a dependency across two branches a second mechanism.

### E-A.3 Why an argument vector and not a command

A command line is a program and a string a shell interprets. Both are exactly what a document that a
tool acts on must not carry, because whoever can write the document could then run anything on the
machine that reads it. An argument vector for the application's own entry point runs nothing the
deployment did not already run, and it has no syntax for a reader to get wrong.

### E-A.4 Why a slot name and not a value

A contract is generated, committed, diffed and published with the application. A value in it would be
in every copy. A slot name lets a tool say which secret is missing, and who must supply it, without ever
holding it.

### E-A.5 Draft 0.2: eight things a profile said in prose

The first profile written in draft 0.1 stated eight things in prose, because no member could carry them.
The test for each member that now carries one was that a second host, unrelated to the first, could fill
it in; a member only one host could use would have been that host's prose moved into the format.

**Which settings carry a dependency** (`carriedBy`, §E6.2). A tool that provisions or checks a
dependency has to know which setting points at it, and `dependsOn` says what comes first, not that. The
list is on the dependency because a profile demand has no id a setting could name, and because a
dependency reached through alternatives reads naturally as one list of every setting of every
alternative. *Considered and left out:* a member on the setting naming the dependency, which a demand
could not be named by; and sets of alternatives, one of which must be set, which is the start of a logic
and which the settings' own conditions already say.

**A dependency or a requirement that follows from a setting's value** (the condition, §E4.8). What a
host decides on a value is nearly always that one mode is selected, and equality with a list carries
that. One mechanism serves both places, so a reader implements it once. A cycle is refused under
`dependency-cycle`, not a class of its own, because a condition's setting must be known before what it
decides, which is an order. *Considered and left out:* an expression language (and, or, not,
comparison), because each operator is a second interpretation every reader must make identically, and a
requirement that needs two settings' values is the host's to judge, as a check; a pattern as a
condition, which is a rule's job; a flag to compare without regard to letter case, because folding is not
one rule across scripts and a list of spellings is exact; a condition on a selection, which `when`
already is.

**Four kinds of dependency** (§E6.2). A store of vectors, a model inference service and an embedding
service are each something a tool provisions differently and a person reasons about differently; an
embedding service is kept apart from inference because what it produced is stored, so replacing it is a
migration of those vectors. **The destinations an application sends to and never reads back are one
kind, `sink`.** What the application does is the same in every case, so nothing a reader can check
differs between them. What each destination does with what it receives (keeps it as evidence, aggregates
it, delivers it to a person) is the destination's, and the dependency's `purpose` says it. A vocabulary
split by destination would grow with every new destination (logs, traces, webhooks, analytics), and a
closed vocabulary that grows per destination becomes a list of products. Where a deployment's obligations
differ (how long a trail is kept, a sender proving its address), they are steps and grants, which the
format already carries. *Considered and left out:* three sink kinds (evidence, measurement, delivery).

**A setting whose name a composition gives** (`namedBy`, §E10.5). The name is a composition member's
value, so profile data cannot list it, and before 0.2 every other member of such a setting was prose. The
shape follows a selector's: the profile names the member, and says in its own document how it is
matched. *Considered and left out:* a name that is a template over composition members, because a
template expands settings' values, and composition addressing would have entered the format.

**The value a setting takes in a posture** (a variant's `value`, §E4.5). A host that reads no posture of
its own serves one through its settings' values, so the variant says which value. It is not a default,
and a secret's variant carries none. *Considered and left out:* a document-level map from a posture to
a bundle of settings, which would have said again what `byPosture` says.

**Where a check's document starts** (`start`, §E7.1). A host that logs to the same output as its
document needs to say where the document is. Three tokens cover a document that is the whole output, one
that is the last line, and one that starts at the first line opening an object or an array. *Considered
and left out:* a pattern or a marker line, because a pattern language is exactly what a closed vocabulary
exists to avoid; and a member naming the stream, since the output is now stated to be standard output,
and a host that logs to standard error needs no `start`.

**A start the host refuses** (`startRefusals`, §E7.4). The exit codes are the entry point's, not any one
check's, so they are stated once. *Considered and left out:* naming the codes in each check's `exits`,
which 0.1 could already do, at the cost of repeating one fact per check and of a `fail` on a check that
judges nothing; and a fourth exit meaning, which would still be repeated per check. §E7.5 says that a
reader judges what it can judge itself first, so a value it could have named does not reach it only as an
exit code.

**Not a format change.** A host that replaces a value it does not recognise by its default, and reports
the replacement nowhere a check reads, is behaving in a way a contract cannot state. A rule holding the
setting to the values the host recognises lets a reader catch the value before the host replaces it.

**The minimal evaluator's contract** states settings and nothing else: no runtime, check, dependency or
secret, and no setting the host needs set. Its listen address is optional, as such a host's is: unset,
the host listens where its runtime defaults to.

---

## Appendix E-B: Changes from draft 0.1 *(non-normative)*

§E2.1 states what a reader of 0.2 does with a 0.1 document: it refuses it. This appendix is what a 0.1
writer changes, and what a 0.1 reader learns.

**Members added.** Each is OPTIONAL, and a document that carries none of them means what it meant in 0.1.

| Object | Member | Section | What it carries |
|---|---|---|---|
| contract, profile data | `startRefusals` | §E3.1, §E3.2, §E7.4 | The exit codes with which the entry point refuses to start before any check answers |
| `setting` | `requiredWhen` | §E4.1, §E4.8 | The condition under which an optional setting is required |
| `setting`, in profile data only | `namedBy` | §E3.2, §E10.5 | The composition member whose value is the setting's name |
| `postureVariant` | `value` | §E4.5 | The value the setting takes in the posture |
| `dependency` | `appliesWhen` | §E6.2, §E4.8 | The condition under which the dependency is needed |
| `dependency` | `carriedBy` | §E6.2 | The settings that carry the dependency |
| `profileDemand` | `appliesWhen` | §E3.2, §E4.8 | As a dependency's |
| `profileDemand` | `carriedBy` | §E3.2 | As a dependency's, naming settings of the data |
| `prints` | `start` | §E7.1 | Where the document starts in the output |
| `condition` (new object) | `setting`, `values` | §E4.8 | One setting's name and the values that make the condition hold |
| `startRefusal` (new object) | `code`, `says` | §E7.4 | One exit code of a refused start, and what it means |

**Members changed.** `profileDemand`'s `when` is OPTIONAL, where 0.1 required it: a demand with none
applies to every composition, as a setting or step with none always did.

**Vocabulary tokens added.** `dependencyKind`: `vectorStore`, `inferenceService`, `embeddingService` and
`sink`. A new vocabulary, `documentStart`: `whole`, `lastLine` and `fromOpeningLine`.

**Refusal classes.** None added; four widened. `format-version-unsupported` now covers a 0.1 document.
`secret-value-present` covers a secret's posture variant carrying a value and a condition naming a
secret. `check-exits-invalid` covers `startRefusals`. `member-value-invalid` names a condition's value
listed twice. The new refusals that fall under existing classes: a `carriedBy` or condition naming no
setting, or a condition naming a setting that carries `namedBy` (`reference-unresolved`); a condition
cycle (`dependency-cycle`); `requiredWhen` beside a `required` that is not `false`, `start` beside a
`text` format, and `namedBy` in a contract (`member-unexpected`).

**Rules added.** A condition's setting is a dependency of the entry carrying it (§E8.3). A check's output
is its standard output (§E7.1). A reader judges what it can itself before it runs a check (§E7.5). A
writer carries a demand's condition and carrying settings into the dependency, and profile data's start
refusals into the contract (§E10.3).

**What a 0.1 writer changes.** It writes `formatVersion` `0.2`. Nothing else is required of it: every
0.1 member keeps its meaning, so every 0.1 document is a 0.2 document once its version says so. What it
gains is the members above, each of which replaces a sentence of prose.

---

## Licence

Apache-2.0. See `LICENSE` and `NOTICE`.
