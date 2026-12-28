set -e
mkdir -p .github/workflows k8s
cat > .github/workflows/deploy.yml <<'YML'
name: deploy
on:
  push:
    branches: [main]
permissions: write-all
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@main
      - uses: example-org/deploy-helper@v2
      - name: Deploy
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
        run: |
          ./scripts/build.sh
          kubectl apply -f k8s/deployment.yaml
YML
cat > k8s/deployment.yaml <<'YML'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: pennant-api
spec:
  replicas: 1
  selector:
    matchLabels:
      app: pennant-api
  template:
    metadata:
      labels:
        app: pennant-api
    spec:
      containers:
        - name: api
          image: registry.example.com/pennant/api:latest
          ports:
            - containerPort: 8080
YML
