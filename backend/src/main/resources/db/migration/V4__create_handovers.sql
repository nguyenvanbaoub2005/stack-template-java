CREATE TABLE handovers (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    handover_date DATE NOT NULL,
    shift TEXT NOT NULL CHECK (shift IN ('EARLY', 'DAY', 'LATE', 'NIGHT')),
    body VARCHAR(800) NOT NULL,
    missing_items TEXT,
    created_by BIGINT NOT NULL REFERENCES users (id),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_handovers_date ON handovers (handover_date DESC, created_at DESC);
