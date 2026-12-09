# t1 graph
```mermaid
graph LR
  a --> b
```
# t2 flowchart plain
```mermaid
flowchart LR
  a["A"] --> b["B"]
```
# t3 cylinder and label
```mermaid
flowchart LR
  a[("db")] -->|"x y"| b["B"]
```
# t4 subgraph
```mermaid
flowchart LR
  subgraph P["Pub"]
    a["A"]
  end
  v(["V"]) -->|"r"| P
```
