# FixFlow Backend

The backend uses a layered architecture. Controllers handle HTTP requests, services contain application logic, and repositories access the database.

## Data flow

```mermaid
flowchart LR
    Client[Client] --> Controller[Controller]
    Controller -->|Calls| Service[Service]
    Service -->|Calls| Repository[Repository]
    Repository -->|Reads and writes| Database[(Database)]

    Database --> Repository
    Repository --> Service
    Service --> Controller
    Controller --> Client

    DI[Dependency Injection] -. injects repository .-> Service
    DI -. injects service .-> Controller
```

## Layer rules

- A controller calls a service only.
- A service contains business logic and calls repositories when data is needed.
- A repository is responsible for database access only.
- Dependency injection wires repositories into services and services into controllers.
