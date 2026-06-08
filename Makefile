.PHONY: up down db worker test sync-region install

up:
	docker compose up -d

down:
	docker compose down

db:
	docker compose up -d postgres redis

install:
	npm install
	cd services/eis-worker && pip install -e .

worker:
	cd services/eis-worker && eis --help

test:
	cd services/eis-worker && python -m pytest tests/ -v

test-connection:
	cd services/eis-worker && eis test-connection

sync-region:
	cd services/eis-worker && eis sync-region -r $(REGION) -d $(DATE)

dev:
	npm run dev

build:
	npm run build
