#!/bin/bash
# Activation script for deviguard project
source .venv/bin/activate
export $(grep -v '^#' backend/.env | xargs)
echo "Environment activated. Variables loaded from backend/.env"