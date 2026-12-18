PYTHON ?= python3
VENV := .venv
BIN := $(VENV)/bin

.PHONY: setup run test clean

# Create the virtual environment and install the package with its test tools.
setup:
	$(PYTHON) -m venv $(VENV)
	$(BIN)/python -m pip install --upgrade pip
	$(BIN)/python -m pip install -e ".[dev]"

# Generate data (seed 7), analyze, score, and rewrite docs/index.html and docs/decision-memo.md.
run:
	$(BIN)/python -m fleet_eos run --seed 7

test:
	$(BIN)/python -m pytest -q

clean:
	rm -rf out .pytest_cache
