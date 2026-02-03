import { configureMonacoYaml, __getMonacoYamlTestApi } from "../dist/index.js";
import { init as initMonaco } from "https://esm.sh/modern-monaco";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing root element");
}

const initialValue = `# Sample config
app:
  name: demo-app
  environment: staging
  owners:
    - name: Alice
      role: admin
    - name: Bob
      role: viewer
features:
  enabled: true
  mode: canary
  rollout:
    steps: 3
    strategy: linear
    thresholds:
      errorRate: 0.02
      p95LatencyMs: 250
logging:
  level: info
  format: json
  sinks:
    - type: stdout
    - type: file
      path: /var/log/app.log
resources:
  replicas: "two"
  cpu: "500m"
  memory: "256Mi"
  limits:
    cpu: "1000m"
    memory: "512Mi"
http:
  port: 8080
  tls:
    enabled: false
    minVersion: TLS1_2
  cors:
    enabled: true
    allowedOrigins:
      - https://example.com
      - https://staging.example.com
    methods: [GET, POST, PUT]
  timeouts:
    connectMs: 500
    readMs: 2000
    writeMs: 2000
schedule:
  timezone: UTC
  windows:
    - day: mon
      start: "09:00"
      end: "17:00"
    - day: tue
      start: "09:00"
      end: "17:00"
links:
  homepage: https://example.com
`;

const schema = {
  $id: "inmemory://schema.yaml",
  type: "object",
  required: ["app", "features", "logging", "resources", "http"],
  properties: {
    app: {
      type: "object",
      description: "Application metadata and ownership.",
      required: ["name", "environment"],
      properties: {
        name: { type: "string", minLength: 3, description: "Application name." },
        environment: {
          type: "string",
          enum: ["dev", "staging", "prod"],
          default: "dev",
          description: "Deployment environment."
        },
        region: {
          type: "string",
          enum: ["us-east-1", "eu-west-1"],
          description: "Primary region for the app."
        },
        owners: {
          type: "array",
          description: "List of application owners.",
          items: {
            type: "object",
            description: "Owner definition.",
            required: ["name", "role"],
            properties: {
              name: { type: "string", description: "Owner display name." },
              role: {
                type: "string",
                enum: ["admin", "editor", "viewer"],
                description: "Owner role."
              }
            }
          }
        }
      }
    },
    cache: {
      type: "object",
      description: "Cache settings.",
      properties: {
        enabled: { type: "boolean", default: true, description: "Enable cache." },
        strategy: {
          type: "string",
          enum: ["memory", "disk"],
          default: "memory",
          description: "Cache backend type."
        }
      }
    },
    features: {
      type: "object",
      description: "Feature flag configuration.",
      properties: {
        enabled: { type: "boolean", default: false, description: "Feature toggles." },
        mode: {
          type: "string",
          enum: ["off", "canary", "full"],
          description: "Feature rollout mode."
        },
        rollout: {
          type: "object",
          description: "Rollout rules.",
          properties: {
            steps: {
              type: "integer",
              minimum: 1,
              maximum: 10,
              default: 3,
              description: "Number of rollout steps."
            },
            strategy: {
              type: "string",
              enum: ["linear", "exponential"],
              default: "linear",
              description: "Rollout strategy."
            },
            thresholds: {
              type: "object",
              description: "Rollout thresholds.",
              properties: {
                errorRate: {
                  type: "number",
                  minimum: 0,
                  maximum: 1,
                  description: "Allowed error rate."
                },
                p95LatencyMs: {
                  type: "integer",
                  minimum: 10,
                  description: "P95 latency threshold in ms."
                }
              }
            }
          }
        }
      }
    },
    logging: {
      type: "object",
      description: "Logging configuration.",
      required: ["level"],
      properties: {
        level: {
          type: "string",
          enum: ["trace", "debug", "info", "warn", "error"],
          default: "info",
          description: "Log level."
        },
        format: {
          type: "string",
          enum: ["text", "json"],
          default: "text",
          description: "Log format."
        },
        sinks: {
          type: "array",
          description: "Output targets for logs.",
          items: {
            type: "object",
            description: "Log sink definition.",
            required: ["type"],
            properties: {
              type: {
                type: "string",
                enum: ["stdout", "file"],
                description: "Sink type."
              },
              path: { type: "string", description: "File path for file sink." }
            },
            allOf: [
              {
                if: { properties: { type: { const: "file" } } },
                then: { required: ["path"] }
              }
            ]
          }
        }
      }
    },
    resources: {
      type: "object",
      description: "Resource requests and limits.",
      properties: {
        replicas: {
          type: "integer",
          minimum: 1,
          default: 1,
          description: "Replica count."
        },
        cpu: { type: "string", description: "CPU request." },
        memory: { type: "string", description: "Memory request." },
        limits: {
          type: "object",
          description: "Resource limits.",
          properties: {
            cpu: { type: "string", description: "CPU limit." },
            memory: { type: "string", description: "Memory limit." }
          }
        }
      }
    },
    http: {
      type: "object",
      description: "HTTP server configuration.",
      required: ["port"],
      properties: {
        port: {
          type: "integer",
          minimum: 1,
          maximum: 65535,
          default: 8080,
          description: "Listening port."
        },
        tls: {
          type: "object",
          description: "TLS configuration.",
          properties: {
            enabled: { type: "boolean", default: false, description: "Enable TLS." },
            minVersion: {
              type: "string",
              enum: ["TLS1_0", "TLS1_1", "TLS1_2", "TLS1_3"],
              default: "TLS1_2",
              description: "Minimum TLS version."
            }
          }
        },
        cors: {
          type: "object",
          description: "CORS settings.",
          properties: {
            enabled: { type: "boolean", default: false, description: "Enable CORS." },
            allowedOrigins: {
              type: "array",
              description: "Allowed origins.",
              items: { type: "string", format: "uri" }
            },
            methods: {
              type: "array",
              description: "Allowed HTTP methods.",
              items: {
                type: "string",
                enum: ["GET", "POST", "PUT", "PATCH", "DELETE"]
              }
            }
          }
        },
        timeouts: {
          type: "object",
          description: "HTTP timeout settings.",
          properties: {
            connectMs: {
              type: "integer",
              minimum: 1,
              default: 500,
              description: "Connect timeout in ms."
            },
            readMs: {
              type: "integer",
              minimum: 1,
              default: 2000,
              description: "Read timeout in ms."
            },
            writeMs: {
              type: "integer",
              minimum: 1,
              default: 2000,
              description: "Write timeout in ms."
            }
          }
        }
      }
    },
    links: {
      type: "object",
      description: "Related links.",
      properties: {
        homepage: { type: "string", format: "uri", description: "Homepage URL." }
      }
    },
    schedule: {
      type: "object",
      description: "Maintenance schedule.",
      properties: {
        timezone: { type: "string", default: "UTC", description: "Schedule timezone." },
        windows: {
          type: "array",
          description: "Maintenance windows.",
          items: {
            type: "object",
            description: "Window definition.",
            required: ["day", "start", "end"],
            properties: {
              day: {
                type: "string",
                enum: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
                description: "Day of week."
              },
              start: {
                type: "string",
                pattern: "^\\d{2}:\\d{2}$",
                description: "Start time (HH:MM)."
              },
              end: {
                type: "string",
                pattern: "^\\d{2}:\\d{2}$",
                description: "End time (HH:MM)."
              }
            }
          }
        }
      }
    }
  }
};

async function boot() {
  const monaco = await initMonaco();
  const modelUri = monaco.Uri.parse("inmemory://model/config.yaml");
  const model = monaco.editor.createModel(initialValue, "yaml", modelUri);

  const editor = monaco.editor.create(root, {
    model,
    theme: "vs-dark",
    automaticLayout: true,
    minimap: { enabled: true },
    quickSuggestions: true,
    suggestOnTriggerCharacters: true,
    hover: { enabled: true },
    formatOnType: true,
    formatOnPaste: true
  });

  configureMonacoYaml(monaco, {
    completion: true,
    hover: true,
    validate: true,
    format: true,
    customTags: ["!env", "!secret"],
    schemas: [
      {
        uri: "inmemory://schema.yaml",
        fileMatch: ["**/*.yaml", "**/*.yml", "inmemory://model/*.yaml"],
        schema
      }
    ],
    enableSchemaRequest: false,
    yamlVersion: "1.2",
    isKubernetes: false
  });

  window.__yamlTest = {
    modelUri: model?.uri.toString(),
    editor,
    monaco,
    schema,
    getTestApi: () => __getMonacoYamlTestApi(monaco),
    getMarkers: () =>
      monaco.editor.getModelMarkers({ resource: model?.uri ?? null })
  };
}

boot().catch((err) => {
  window.__yamlInitError = String(err);
  console.error(err);
});
