<?php

declare(strict_types=1);

namespace AntWorld\Model;

/** Why the model says no. The value is the code the game gets. */
enum Refusal: string
{
    case BadInvite = 'bad-invite';
    case PlayingElsewhere = 'playing-elsewhere';
    case NewerSave = 'newer-save';
    case NoSuchSave = 'no-such-save';
    case TooOften = 'too-often';
}
