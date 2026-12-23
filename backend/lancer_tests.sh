#!/bin/sh
# Lancé dans le conteneur « tests » (voir infra/docker-compose.yml).
set -e
pip install --quiet --user -r requirements-dev.txt
export PATH="$HOME/.local/bin:$PATH" COVERAGE_FILE=/tmp/.coverage
ruff check --no-cache .
python manage.py makemigrations --check --dry-run --settings config.settings_test
coverage run manage.py test --settings config.settings_test
# Objectif du cahier des charges : au moins 60 %.
coverage report --fail-under=60
