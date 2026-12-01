package converters

import (
	"github.com/samber/lo"

	"github.com/samuraivf/habit/internal/domain/amount"
	"github.com/samuraivf/habit/internal/domain/board"
	"github.com/samuraivf/habit/internal/domain/period"
	habitv1 "github.com/samuraivf/habit/internal/gen/habit/v1"
)

var (
	periods = map[habitv1.Period]period.Kind{
		habitv1.Period_PERIOD_DAY:   period.Day,
		habitv1.Period_PERIOD_WEEK:  period.Week,
		habitv1.Period_PERIOD_MONTH: period.Month,
		habitv1.Period_PERIOD_YEAR:  period.Year,
	}
	periodMessages = lo.Invert(periods)
)

func Target(value *habitv1.Target) *board.Target {
	if value == nil {
		return nil
	}

	return &board.Target{Period: periods[value.GetPeriod()], Amount: amount.Amount(value.GetAmount())}
}

func TargetMessage(value *board.Target) *habitv1.Target {
	if value == nil {
		return nil
	}

	return &habitv1.Target{Period: periodMessages[value.Period], Amount: int64(value.Amount)}
}

func Period(value habitv1.Period) period.Kind {
	return periods[value]
}

func PeriodMessage(value period.Kind) habitv1.Period {
	return periodMessages[value]
}
