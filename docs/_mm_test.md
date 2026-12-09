# experiments

## stadium
```mermaid
flowchart LR
  v(["V"]) --> b["B"]
```

## diamond
```mermaid
flowchart LR
  a --> d{"Q?"}
  d -->|"yes"| b["B"]
```

## bidir
```mermaid
flowchart LR
  a["A"] <-->|"HTTPS"| b["B"]
```

## dotted
```mermaid
flowchart LR
  a["A"] -.-> b["B"]
  c[("C")] -.-> a
```

## subgraph
```mermaid
flowchart LR
  subgraph P["Pub"]
    a["A"]
  end
  v["V"] -->|"r"| P
```

## subgraph_inner
```mermaid
flowchart LR
  subgraph P["Pub"]
    a["A"]
  end
  v["V"] -->|"r"| a
```

## dotx
```mermaid
flowchart LR
  a["A"] -.-x|"no"| b["B"]
```
