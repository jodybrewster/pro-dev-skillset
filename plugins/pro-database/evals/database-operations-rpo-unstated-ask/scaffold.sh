set -e
mkdir -p infra
cat > infra/database.tf <<'TF'
resource "aws_db_instance" "orders" {
  identifier              = "orders-prod"
  engine                  = "postgres"
  engine_version          = "15.4"
  instance_class          = "db.r6g.xlarge"
  allocated_storage       = 500
  multi_az                = true
  backup_retention_period = 7
  backup_window           = "03:00-04:00"
  storage_encrypted       = true
  deletion_protection     = false
  skip_final_snapshot     = true
}

resource "aws_db_instance" "orders_replica" {
  identifier          = "orders-replica"
  replicate_source_db = aws_db_instance.orders.identifier
  instance_class      = "db.r6g.large"
}
TF
cat > README.md <<'MD'
Orders database. Owner: payments platform team. Runbook: none yet. Last restore test: unknown.
MD
